import { sanitizeCustomCss } from './sanitize-custom-css';

describe('sanitizeCustomCss', () => {
  it('keeps ordinary rules untouched', () => {
    const css = '.status-header { letter-spacing: -0.02em; color: #111; }';
    expect(sanitizeCustomCss(css)).toEqual({ css, removed: [] });
  });

  it('returns an empty result for missing input', () => {
    expect(sanitizeCustomCss(null)).toEqual({ css: '', removed: [] });
    expect(sanitizeCustomCss(undefined)).toEqual({ css: '', removed: [] });
  });

  it('strips script tags', () => {
    const result = sanitizeCustomCss('body {} <script>alert(1)</script>');
    expect(result.css).not.toContain('script');
    expect(result.removed).toContain('script tags');
  });

  it('strips javascript: URLs', () => {
    const result = sanitizeCustomCss('a { background: url(javascript:alert(1)); }');
    expect(result.css).not.toContain('javascript:');
  });

  it('strips @import so the page cannot pull a remote stylesheet', () => {
    const result = sanitizeCustomCss('@import url("https://evil.example/x.css"); body {}');
    expect(result.css).not.toContain('@import');
    expect(result.removed).toContain('@import');
  });

  it('strips expression() and -moz-binding', () => {
    const result = sanitizeCustomCss('div { width: expression(alert(1)); -moz-binding: url(x); }');
    expect(result.css).not.toContain('expression(');
    expect(result.css).not.toContain('-moz-binding');
  });

  it('allows https and data:image urls', () => {
    const css = '.a { background: url("https://cdn.example/a.png"); }';
    expect(sanitizeCustomCss(css).css).toContain('https://cdn.example/a.png');

    const dataCss = '.b { background: url(data:image/png;base64,AAA); }';
    expect(sanitizeCustomCss(dataCss).css).toContain('data:image/png');
  });

  it('replaces a url() with an unsafe scheme', () => {
    const result = sanitizeCustomCss('.c { background: url(http://insecure.example/a.png); }');
    expect(result.css).not.toContain('http://insecure.example');
    expect(result.removed).toContain('unsafe url()');
  });

  it('reports each removal reason only once', () => {
    const result = sanitizeCustomCss('@import "a"; @import "b";');
    expect(result.removed.filter((reason) => reason === '@import')).toHaveLength(1);
  });
});

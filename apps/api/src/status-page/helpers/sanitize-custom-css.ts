/**
 * Patterns that let CSS reach outside the stylesheet. Custom CSS is authored by
 * a paying operator, but it is served to their customers, so anything that can
 * execute script or exfiltrate a visitor's request is stripped rather than
 * trusted.
 */
const FORBIDDEN_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /<\/?\s*script/gi, reason: 'script tags' },
  { pattern: /javascript\s*:/gi, reason: 'javascript: URLs' },
  { pattern: /expression\s*\(/gi, reason: 'expression()' },
  { pattern: /@import\b/gi, reason: '@import' },
  { pattern: /behaviou?r\s*:/gi, reason: 'behavior properties' },
  { pattern: /-moz-binding\s*:/gi, reason: '-moz-binding' },
  { pattern: /<\/?\s*style/gi, reason: 'style tags' },
];

export interface SanitizedCss {
  css: string;
  /** Human-readable list of what was removed, for surfacing back to the author. */
  removed: string[];
}

export const sanitizeCustomCss = (input: string | null | undefined): SanitizedCss => {
  if (!input) return { css: '', removed: [] };

  const removed: string[] = [];
  let css = input;

  for (const { pattern, reason } of FORBIDDEN_PATTERNS) {
    if (pattern.test(css)) {
      removed.push(reason);
      css = css.replace(pattern, '');
    }
    pattern.lastIndex = 0;
  }

  // `url()` may only reference data URIs and https resources — never a scheme
  // that could run code or leak over plain http.
  css = css.replace(/url\(\s*(['"]?)([^'")]*)\1\s*\)/gi, (match, _quote, url: string) => {
    const value = url.trim();
    if (/^(https:\/\/|data:image\/|\/|#)/i.test(value)) return match;
    removed.push('unsafe url()');
    return 'none';
  });

  return { css: css.trim(), removed: [...new Set(removed)] };
};

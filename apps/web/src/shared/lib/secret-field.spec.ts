import { isSecretChanged, KEEP_SECRET, toSecretPayload } from './secret-field';

describe('toSecretPayload', () => {
  it('omits the field when the stored secret is kept', () => {
    expect(toSecretPayload(KEEP_SECRET)).toBeUndefined();
    expect(toSecretPayload({ mode: 'keep', value: 'ignored' })).toBeUndefined();
  });

  it('sends the typed value when replacing', () => {
    expect(toSecretPayload({ mode: 'replace', value: 's3cret' })).toBe('s3cret');
  });

  it('treats an empty replacement as nothing typed', () => {
    expect(toSecretPayload({ mode: 'replace', value: '' })).toBeUndefined();
  });

  it('sends null when clearing, whatever the leftover value', () => {
    expect(toSecretPayload({ mode: 'clear', value: '' })).toBeNull();
    expect(toSecretPayload({ mode: 'clear', value: 'x' })).toBeNull();
  });
});

describe('isSecretChanged', () => {
  it('is true only when something would be sent', () => {
    expect(isSecretChanged(KEEP_SECRET)).toBe(false);
    expect(isSecretChanged({ mode: 'replace', value: '' })).toBe(false);
    expect(isSecretChanged({ mode: 'replace', value: 'a' })).toBe(true);
    expect(isSecretChanged({ mode: 'clear', value: '' })).toBe(true);
  });
});

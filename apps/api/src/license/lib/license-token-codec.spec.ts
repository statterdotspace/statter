import { openLicenseToken, sealLicenseToken } from './license-token-codec';

const KEY = Buffer.alloc(32, 7).toString('base64');

describe('license token codec', () => {
  it('seals and opens a token', () => {
    const sealed = sealLicenseToken('token-value', KEY);
    expect(sealed).not.toContain('token-value');
    expect(openLicenseToken(sealed, KEY)).toBe('token-value');
  });

  it('refuses to store a token without a key', () => {
    expect(() => sealLicenseToken('token-value', undefined)).toThrow();
    expect(() => sealLicenseToken('token-value', '')).toThrow();
  });

  it('still reads a plain token stored by an older version', () => {
    expect(openLicenseToken('legacy-plain-token', KEY)).toBe('legacy-plain-token');
  });
});

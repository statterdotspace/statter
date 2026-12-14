import { sealSecret, sealSecretWithKeyring, parseKeyring } from '@statter/utils';
import { decryptLicenseToken } from './decrypt-license-token';

const KEY = Buffer.alloc(32, 7).toString('base64');
const KEYS = `k1:${KEY}`;
const TOKEN = 'stl1.payload.signature';

describe('decryptLicenseToken', () => {
  it('passes null and plain tokens through', () => {
    expect(decryptLicenseToken(null, {})).toBeNull();
    expect(decryptLicenseToken(TOKEN, {})).toBe(TOKEN);
  });

  it('opens enc:v1 with MONITOR_SECRETS_KEY', () => {
    expect(decryptLicenseToken(sealSecret(TOKEN, KEY), { MONITOR_SECRETS_KEY: KEY })).toBe(TOKEN);
  });

  it('opens enc:v2 with INTEGRATION_SECRETS_KEYS', () => {
    const sealed = sealSecretWithKeyring(TOKEN, parseKeyring(KEYS));
    expect(decryptLicenseToken(sealed, { INTEGRATION_SECRETS_KEYS: KEYS })).toBe(TOKEN);
  });

  it('returns null when the key is missing or wrong', () => {
    const sealed = sealSecret(TOKEN, KEY);
    expect(decryptLicenseToken(sealed, {})).toBeNull();
    expect(
      decryptLicenseToken(sealed, { MONITOR_SECRETS_KEY: Buffer.alloc(32, 1).toString('base64') })
    ).toBeNull();
  });

  it('treats an empty string as no token', () => {
    expect(decryptLicenseToken('', {})).toBeNull();
    expect(decryptLicenseToken('  ', {})).toBeNull();
  });

  it('returns null for an unknown enc: version or a non-stl1 plain string', () => {
    expect(decryptLicenseToken('enc:v9:abc', {})).toBeNull();
    expect(decryptLicenseToken('garbage', {})).toBeNull();
  });
});

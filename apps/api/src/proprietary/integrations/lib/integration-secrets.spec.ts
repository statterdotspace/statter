// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { randomBytes } from 'crypto';
import {
  openSecret,
  openSecretWithKeyring,
  parseKeyring,
  sealSecret,
  sealSecretWithKeyring,
} from '@statter/utils';
import { generateWebhookSecret, openCredentials, sealCredentials } from './integration-secrets';

const newKey = () => randomBytes(32).toString('base64');

describe('secret keyring', () => {
  const k1 = newKey();
  const k2 = newKey();

  it('parses entries in order — the first one is active', () => {
    const keyring = parseKeyring(`k2:${k2}, k1:${k1}`);

    expect(keyring.activeKeyId).toBe('k2');
    expect([...keyring.keys.keys()]).toEqual(['k2', 'k1']);
  });

  it('throws when the keyring is not set', () => {
    expect(() => parseKeyring(undefined)).toThrow();
  });

  it('seals with the active key and names it', () => {
    const sealed = sealSecretWithKeyring('ghp_secret', parseKeyring(`k2:${k2},k1:${k1}`));

    expect(sealed.startsWith('enc:v2:k2:')).toBe(true);
    expect(sealed).not.toContain('ghp_secret');
  });

  it('still opens values sealed with a retired key after rotation', () => {
    const sealedWithOld = sealSecretWithKeyring('old-token', parseKeyring(`k1:${k1}`));
    const rotated = parseKeyring(`k2:${k2},k1:${k1}`);

    expect(openSecretWithKeyring(sealedWithOld, rotated)).toBe('old-token');
  });

  it('refuses a value whose key is gone', () => {
    const sealed = sealSecretWithKeyring('token', parseKeyring(`k1:${k1}`));

    expect(() => openSecretWithKeyring(sealed, parseKeyring(`k2:${k2}`))).toThrow(/no key "k1"/);
  });

  it('detects tampering', () => {
    const keyring = parseKeyring(`k1:${k1}`);
    const sealed = sealSecretWithKeyring('token', keyring);
    const parts = sealed.split(':');
    const ciphertext = Buffer.from(parts[5], 'base64');
    ciphertext[0] ^= 0xff;
    parts[5] = ciphertext.toString('base64');

    expect(() => openSecretWithKeyring(parts.join(':'), keyring)).toThrow();
  });

  it('does not open v1 values — those belong to MONITOR_SECRETS_KEY', () => {
    expect(() => openSecretWithKeyring(sealSecret('pw', k1), parseKeyring(`k1:${k1}`))).toThrow();
  });

  it('leaves the v1 helpers untouched', () => {
    expect(openSecret(sealSecret('pw', k1), k1)).toBe('pw');
    expect(sealSecret('pw', k1).startsWith('enc:v1:')).toBe(true);
  });

  it('round-trips credentials without exposing them', () => {
    const keyring = parseKeyring(`k1:${k1}`);
    const sealed = sealCredentials({ v: 1, appId: '42', clientSecret: 'app-secret' }, keyring);

    expect(sealed).not.toContain('app-secret');
    expect(openCredentials(sealed, keyring)).toEqual({
      v: 1,
      appId: '42',
      clientSecret: 'app-secret',
    });
  });

  it('generates unguessable webhook secrets', () => {
    const secret = generateWebhookSecret();

    expect(secret.length).toBeGreaterThanOrEqual(43);
    expect(generateWebhookSecret()).not.toBe(secret);
  });
});

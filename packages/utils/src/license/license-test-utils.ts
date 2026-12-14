import { generateKeyPairSync, sign } from 'node:crypto';
import type { LicensePayload } from './license.types';
import { LicenseFeature } from './license-feature';

export const b64url = (value: string | Buffer): string => Buffer.from(value).toString('base64url');

export function createKeyPair(kid = 'k1') {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  return {
    kid,
    privateKey,
    publicKeyBase64: publicKey.export({ format: 'der', type: 'spki' }).toString('base64'),
  };
}

export type TestKeyPair = ReturnType<typeof createKeyPair>;

export function signToken(prefix: string, payload: unknown, privateKey: TestKeyPair['privateKey']) {
  const signingInput = `${prefix}.${b64url(JSON.stringify(payload))}`;
  return `${signingInput}.${b64url(sign(null, Buffer.from(signingInput), privateKey))}`;
}

export const NOW = new Date('2026-06-01T12:00:00Z');
export const nowSec = Math.floor(NOW.getTime() / 1000);

export const makePayload = (overrides: Record<string, unknown> = {}): LicensePayload =>
  ({
    v: 1,
    kid: 'k1',
    lid: 'lic-1',
    customerRef: 'cust-1',
    edition: 'enterprise',
    features: [LicenseFeature.AUDIT_LOG, LicenseFeature.SSO],
    limits: { maxMonitors: 100 },
    iat: nowSec - 3600,
    exp: nowSec + 86400 * 365,
    ...overrides,
  }) as LicensePayload;

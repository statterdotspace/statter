import { generateKeyPairSync, sign } from 'node:crypto';
import { LICENSE_PUBLIC_KEYS, LicenseFeature } from '@statter/utils';

// Signs with a throwaway key registered as the trusted `LICENSE_PUBLIC_KEYS['k1']` for the test.
const pair = generateKeyPairSync('ed25519');
const PUBLIC_KEY = pair.publicKey.export({ format: 'der', type: 'spki' }).toString('base64');

const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');

const signToken = (prefix: string, payload: unknown, privateKey = pair.privateKey) => {
  const signingInput = `${prefix}.${encode(payload)}`;
  return `${signingInput}.${sign(null, Buffer.from(signingInput), privateKey).toString('base64url')}`;
};

export const trustTestKey = (): void => {
  LICENSE_PUBLIC_KEYS['k1'] = PUBLIC_KEY;
};

export const untrustTestKey = (): void => {
  delete LICENSE_PUBLIC_KEYS['k1'];
};

const nowSec = () => Math.floor(Date.now() / 1000);

export const signLicense = (overrides: Record<string, unknown> = {}): string =>
  signToken('stl1', {
    v: 1,
    kid: 'k1',
    lid: 'lic-1',
    customerRef: 'cust-1',
    edition: 'enterprise',
    features: Object.values(LicenseFeature),
    iat: nowSec() - 3600,
    exp: nowSec() + 86400 * 365,
    ...overrides,
  });

export const signForgedLicense = (): string => {
  const other = generateKeyPairSync('ed25519');
  return signToken(
    'stl1',
    {
      v: 1,
      kid: 'k1',
      lid: 'lic-1',
      customerRef: 'c',
      edition: 'enterprise',
      features: [],
      iat: nowSec() - 10,
      exp: nowSec() + 1000,
    },
    other.privateKey
  );
};

export const signAttestation = (overrides: Record<string, unknown> = {}): string =>
  signToken('sta1', {
    lid: 'lic-1',
    iid: 'instance-1',
    ok: true,
    checkedAt: nowSec(),
    ...overrides,
  });

export const attestationResponse = (attestation: string, status = 200) =>
  new Response(JSON.stringify({ attestation }), { status });

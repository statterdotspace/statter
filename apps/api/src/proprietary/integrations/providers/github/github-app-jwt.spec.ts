// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { createVerify, generateKeyPairSync } from 'crypto';
import { signGithubAppJwt } from './github-app-jwt';

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});

describe('signGithubAppJwt', () => {
  const nowMs = Date.UTC(2026, 11, 10, 12, 0, 0);
  const jwt = signGithubAppJwt('12345', privateKey, nowMs);
  const [header, payload, signature] = jwt.split('.');

  it('is an RS256 token naming the app', () => {
    expect(JSON.parse(Buffer.from(header, 'base64url').toString())).toEqual({
      alg: 'RS256',
      typ: 'JWT',
    });
    expect(JSON.parse(Buffer.from(payload, 'base64url').toString()).iss).toBe('12345');
  });

  it('backdates iat by 60 seconds and expires within 9 minutes', () => {
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
    const now = nowMs / 1000;

    expect(claims.iat).toBe(now - 60);
    expect(claims.exp).toBe(now + 9 * 60);
    expect(claims.exp - now).toBeLessThanOrEqual(10 * 60);
  });

  it('carries a signature that the public key verifies', () => {
    const verifier = createVerify('RSA-SHA256').update(`${header}.${payload}`);

    expect(verifier.verify(publicKey, Buffer.from(signature, 'base64url'))).toBe(true);
  });
});

import { createPublicKey, verify } from 'node:crypto';

const BASE64URL_RE = /^[A-Za-z0-9_-]+$/;
// SPKI DER prefix of an Ed25519 public key; a raw 32-byte key is appended to it.
const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');

export interface DecodedSignedToken {
  payload: unknown;
  signingInput: string;
  signature: Buffer;
}

export function decodeSignedToken(token: string, prefix: string): DecodedSignedToken | null {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== prefix) return null;
  const [, payloadPart, signaturePart] = parts;
  if (!BASE64URL_RE.test(payloadPart) || !BASE64URL_RE.test(signaturePart)) return null;

  try {
    const payload: unknown = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8'));
    return {
      payload,
      signingInput: `${prefix}.${payloadPart}`,
      signature: Buffer.from(signaturePart, 'base64url'),
    };
  } catch {
    return null;
  }
}

export function verifySignature(
  signingInput: string,
  signature: Buffer,
  publicKeyBase64: string
): boolean {
  try {
    const raw = Buffer.from(publicKeyBase64, 'base64');
    const der = raw.length === 32 ? Buffer.concat([ED25519_SPKI_PREFIX, raw]) : raw;
    const key = createPublicKey({ key: der, format: 'der', type: 'spki' });
    return verify(null, Buffer.from(signingInput, 'utf8'), key, signature);
  } catch {
    return false;
  }
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

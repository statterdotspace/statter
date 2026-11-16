import { createHash, randomBytes } from 'crypto';

/** Every token starts with this, so a leaked secret is recognisable in a log. */
export const API_KEY_TOKEN_PREFIX = 'stt';

/** Characters of the secret that form the (non-secret, unique) prefix. */
const PREFIX_SECRET_CHARS = 8;

const SECRET_BYTES = 32;

export interface GeneratedApiKeyToken {
  /** The full secret. Shown to the caller once and never stored. */
  token: string;
  /** `stt_` + the first eight characters — stored for display and log lookup. */
  prefix: string;
  /** SHA-256 of {@link token}, hex encoded. The only copy that is persisted. */
  tokenHash: string;
  /** Last four characters, so the UI can render `stt_ab12cd34…wxyz`. */
  last4: string;
}

/** SHA-256 of a presented token, used to look the key row up. */
export const hashApiKeyToken = (token: string): string =>
  createHash('sha256').update(token.trim()).digest('hex');

/**
 * Mints a new token. 32 random bytes is well past guessing range, and the
 * base64url alphabet survives copy-pasting through shells and CI secrets.
 */
export const generateApiKeyToken = (): GeneratedApiKeyToken => {
  const secret = randomBytes(SECRET_BYTES).toString('base64url');
  const token = `${API_KEY_TOKEN_PREFIX}_${secret}`;

  return {
    token,
    prefix: `${API_KEY_TOKEN_PREFIX}_${secret.slice(0, PREFIX_SECRET_CHARS)}`,
    tokenHash: hashApiKeyToken(token),
    last4: token.slice(-4),
  };
};

/**
 * Pulls the token out of a request's headers. `Authorization: Bearer <token>`
 * is the documented form; `x-api-key` is accepted because webhook senders and
 * simple shell scripts often cannot set an Authorization header.
 */
export const extractApiKeyToken = (headers: Record<string, unknown>): string | null => {
  const authorization = headers['authorization'];
  const authorizationValue = Array.isArray(authorization) ? authorization[0] : authorization;

  if (typeof authorizationValue === 'string') {
    const [scheme, value] = authorizationValue.split(' ');
    if (scheme?.toLowerCase() === 'bearer' && value) return value.trim();
  }

  const headerKey = headers['x-api-key'];
  const headerValue = Array.isArray(headerKey) ? headerKey[0] : headerKey;

  return typeof headerValue === 'string' && headerValue.length > 0 ? headerValue.trim() : null;
};

import { isArray, isString } from '@statter/utils';
import { createHash, randomBytes } from 'crypto';

/** Every token starts with this, so a leaked secret is recognisable in a log. */
export const API_KEY_TOKEN_PREFIX = 'stt';

/** Characters of the secret that form the (non-secret, unique) prefix. */
const PREFIX_SECRET_CHARS = 8;

const SECRET_BYTES = 32;

export interface GeneratedApiKeyToken {
  /** The full secret */
  token: string;
  /** `stt_` + the first eight characters **/
  prefix: string;
  /** SHA-256 of {@link token}, hex encoded. */
  tokenHash: string;
  /** Last four characters, so the UI can render `stt_ab12cd34…wxyz`. */
  last4: string;
}

export const hashApiKeyToken = (token: string): string =>
  createHash('sha256').update(token.trim()).digest('hex');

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

export const extractApiKeyToken = (headers: Record<string, unknown>): string | null => {
  const authorization = headers['authorization'];
  const authorizationValue = Array.isArray(authorization) ? authorization[0] : authorization;

  if (isString(authorizationValue)) {
    const [scheme, value] = authorizationValue.split(' ');
    if (scheme?.toLowerCase() === 'bearer' && value) return value.trim();
  }

  const headerKey = headers['x-api-key'];
  const headerValue = isArray(headerKey) ? headerKey[0] : headerKey;

  return isString(headerValue) && headerValue.length > 0 ? headerValue.trim() : null;
};

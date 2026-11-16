import { createHash } from 'crypto';
import {
  API_KEY_TOKEN_PREFIX,
  extractApiKeyToken,
  generateApiKeyToken,
  hashApiKeyToken,
} from './api-key-token';

describe('api key token helpers', () => {
  describe('generateApiKeyToken', () => {
    it('returns a prefixed token whose prefix and last4 come from the token itself', () => {
      const generated = generateApiKeyToken();

      expect(generated.token.startsWith(`${API_KEY_TOKEN_PREFIX}_`)).toBe(true);
      expect(generated.token.startsWith(generated.prefix)).toBe(true);
      expect(generated.prefix).toHaveLength(`${API_KEY_TOKEN_PREFIX}_`.length + 8);
      expect(generated.last4).toBe(generated.token.slice(-4));
    });

    it('stores only the hash of the token', () => {
      const generated = generateApiKeyToken();

      expect(generated.tokenHash).toBe(
        createHash('sha256').update(generated.token).digest('hex')
      );
      expect(generated.tokenHash).not.toContain(generated.token);
    });

    it('never repeats a token', () => {
      const tokens = new Set(Array.from({ length: 100 }, () => generateApiKeyToken().token));

      expect(tokens.size).toBe(100);
    });
  });

  describe('hashApiKeyToken', () => {
    it('is stable and ignores surrounding whitespace', () => {
      const { token, tokenHash } = generateApiKeyToken();

      expect(hashApiKeyToken(token)).toBe(tokenHash);
      expect(hashApiKeyToken(`  ${token}\n`)).toBe(tokenHash);
    });
  });

  describe('extractApiKeyToken', () => {
    it('reads a bearer token regardless of scheme casing', () => {
      expect(extractApiKeyToken({ authorization: 'Bearer stt_abc' })).toBe('stt_abc');
      expect(extractApiKeyToken({ authorization: 'bearer stt_abc' })).toBe('stt_abc');
    });

    it('falls back to the x-api-key header', () => {
      expect(extractApiKeyToken({ 'x-api-key': 'stt_abc' })).toBe('stt_abc');
    });

    it('prefers the Authorization header when both are present', () => {
      expect(
        extractApiKeyToken({ authorization: 'Bearer stt_from_auth', 'x-api-key': 'stt_from_header' })
      ).toBe('stt_from_auth');
    });

    it('returns null when there is no usable credential', () => {
      expect(extractApiKeyToken({})).toBeNull();
      expect(extractApiKeyToken({ authorization: 'Basic abc' })).toBeNull();
      expect(extractApiKeyToken({ authorization: 'Bearer' })).toBeNull();
      expect(extractApiKeyToken({ 'x-api-key': '' })).toBeNull();
    });
  });
});

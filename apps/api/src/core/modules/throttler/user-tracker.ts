import { TOKEN_NAME } from '../../../auth/constants/cookie.constants';

/**
 * Throttle key per authenticated user instead of per IP. Runs in the global guard, before
 * `JwtAuthGuard` has populated `request.user`, so the subject is read from the access-token
 * cookie WITHOUT verifying it. That is only good for bucketing: a forged `sub` merely picks
 * another bucket, and the route's own guards still reject the request. The security-relevant
 * limits (OTP attempts, cooldown) are keyed server-side on the verified user's email.
 */
export const userTracker = (request: Record<string, unknown>): Promise<string> | string => {
  const cookies = request['cookies'] as Record<string, unknown> | undefined;
  const token = cookies?.[TOKEN_NAME.ACCESS_TOKEN];
  const sub = typeof token === 'string' ? decodeSubject(token) : null;
  return sub ? `user:${sub}` : `ip:${String(request['ip'] ?? 'unknown')}`;
};

const decodeSubject = (token: string): string | null => {
  const payload = token.split('.')[1];
  if (!payload) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: unknown;
    };
    return typeof parsed.sub === 'string' && parsed.sub.length <= 64 ? parsed.sub : null;
  } catch {
    return null;
  }
};

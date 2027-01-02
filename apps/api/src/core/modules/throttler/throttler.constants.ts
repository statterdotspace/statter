const MINUTE_MS = 60_000;

/** Default budget per client IP, applied to every route by the global guard. */
export const DEFAULT_THROTTLE = { limit: 300, ttl: MINUTE_MS };

/** Credential and OTP endpoints: brute-force targets, so far tighter than the default. */
export const AUTH_THROTTLE = { default: { limit: 10, ttl: MINUTE_MS } };

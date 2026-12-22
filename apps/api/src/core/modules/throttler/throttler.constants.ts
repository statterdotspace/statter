import { userTracker } from './user-tracker';

const MINUTE_MS = 60_000;

/** Default budget per client IP, applied to every route by the global guard. */
export const DEFAULT_THROTTLE = { limit: 300, ttl: MINUTE_MS };

/** Credential and OTP endpoints: brute-force targets, so far tighter than the default. */
export const AUTH_THROTTLE = { default: { limit: 10, ttl: MINUTE_MS } };

/** License changes: tight, and counted per user rather than per IP. */
export const LICENSE_THROTTLE = {
  default: { limit: 10, ttl: MINUTE_MS, getTracker: userTracker },
};

/** Read-only license routes (status): looser, still per user. */
export const LICENSE_READ_THROTTLE = {
  default: { limit: 60, ttl: MINUTE_MS, getTracker: userTracker },
};

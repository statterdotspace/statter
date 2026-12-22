// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { providerError, unsafeUrlError } from '../../../core/lib/safe-http';
import {
  clampRateLimitDelayMs,
  classifyDeliveryFailure,
  DELIVERY_MAX_AGE_MS,
  isWithinMaxAge,
  RATE_LIMIT_MAX_DELAY_MS,
  RATE_LIMIT_MIN_DELAY_MS,
  DELIVERY_MAX_ATTEMPTS,
  describeDeliveryError,
  getBackoffDelayMs,
  RATE_LIMIT_DEFAULT_DELAY_MS,
} from './delivery-retry';

const httpError = (status: number | null, retryAfter: number | null = null) =>
  providerError(`POST api.github.com/repos/a/b/issues responded ${status}`, status, retryAfter);

describe('getBackoffDelayMs', () => {
  it('walks 30s, 2m, 10m, 30m, 2h, 6h and stays at 6h', () => {
    expect([1, 2, 3, 4, 5, 6, 7].map(getBackoffDelayMs)).toEqual([
      30_000, 120_000, 600_000, 1_800_000, 7_200_000, 21_600_000, 21_600_000,
    ]);
  });
});

describe('classifyDeliveryFailure', () => {
  it('waits for Retry-After on 429 without spending an attempt', () => {
    expect(classifyDeliveryFailure(httpError(429, 90), 3)).toEqual({
      action: 'reschedule',
      delayMs: 90_000,
    });
    expect(classifyDeliveryFailure(httpError(429), 3)).toEqual({
      action: 'reschedule',
      delayMs: RATE_LIMIT_DEFAULT_DELAY_MS,
    });
  });

  it('clamps Retry-After to between 30 seconds and an hour', () => {
    expect(classifyDeliveryFailure(httpError(429, 0), 1)).toEqual({
      action: 'reschedule',
      delayMs: RATE_LIMIT_MIN_DELAY_MS,
    });
    expect(classifyDeliveryFailure(httpError(429, 7 * 24 * 3600), 1)).toEqual({
      action: 'reschedule',
      delayMs: RATE_LIMIT_MAX_DELAY_MS,
    });
    expect(clampRateLimitDelayMs(Number.NaN)).toBe(RATE_LIMIT_DEFAULT_DELAY_MS);
    expect(clampRateLimitDelayMs(Number.POSITIVE_INFINITY)).toBe(RATE_LIMIT_DEFAULT_DELAY_MS);
  });

  it('allows free reschedules only for a day', () => {
    const now = Date.now();
    expect(isWithinMaxAge(new Date(now - 60_000), now)).toBe(true);
    expect(isWithinMaxAge(new Date(now - DELIVERY_MAX_AGE_MS - 1), now)).toBe(false);
  });

  it('asks for re-authentication on 401', () => {
    expect(classifyDeliveryFailure(httpError(401), 1)).toEqual({ action: 'reauth' });
  });

  it.each([400, 403, 404, 410, 422])('gives up on %s', (status) => {
    expect(classifyDeliveryFailure(httpError(status), 1)).toEqual({ action: 'dead' });
  });

  it.each([408, 409, 500, 502, 503, null])('retries %s with backoff', (status) => {
    expect(classifyDeliveryFailure(httpError(status), 2)).toEqual({
      action: 'retry',
      delayMs: 120_000,
    });
  });

  it('dies after the last attempt', () => {
    expect(classifyDeliveryFailure(httpError(503), DELIVERY_MAX_ATTEMPTS)).toEqual({
      action: 'dead',
    });
  });

  it('treats network errors as retryable and blocked URLs as final', () => {
    expect(classifyDeliveryFailure(new Error('socket hang up'), 1).action).toBe('retry');
    expect(classifyDeliveryFailure(unsafeUrlError('private'), 1).action).toBe('dead');
  });
});

describe('describeDeliveryError', () => {
  it('keeps provider messages and hides unexpected ones', () => {
    expect(describeDeliveryError(httpError(500))).toContain('responded 500');
    expect(describeDeliveryError(new TypeError('secret detail'))).toBe(
      'Unexpected error: TypeError'
    );
  });

  it('truncates to 1000 characters', () => {
    expect(describeDeliveryError(providerError('x'.repeat(5000), 500)).length).toBe(1000);
  });
});

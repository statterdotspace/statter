// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { HttpStatus } from '@nestjs/common';
import {
  getProviderStatus,
  getRetryAfterSeconds,
  isProviderError,
  isUnsafeUrlError,
} from '../../../core/lib/safe-http';

export const DELIVERY_BACKOFF_MS = [
  30_000,
  2 * 60_000,
  10 * 60_000,
  30 * 60_000,
  2 * 60 * 60_000,
  6 * 60 * 60_000,
] as const;

export const DELIVERY_MAX_ATTEMPTS = 7;

export const RATE_LIMIT_DEFAULT_DELAY_MS = 60_000;

export const RATE_LIMIT_MIN_DELAY_MS = 30_000;
export const RATE_LIMIT_MAX_DELAY_MS = 60 * 60_000;

export const WAIT_FOR_CREATE_DELAY_MS = 30_000;

export const DELIVERY_MAX_AGE_MS = 24 * 60 * 60_000;

export const clampRateLimitDelayMs = (retryAfterSeconds: number | null): number => {
  if (retryAfterSeconds === null || !Number.isFinite(retryAfterSeconds)) {
    return RATE_LIMIT_DEFAULT_DELAY_MS;
  }
  return Math.min(
    RATE_LIMIT_MAX_DELAY_MS,
    Math.max(RATE_LIMIT_MIN_DELAY_MS, Math.round(retryAfterSeconds * 1000))
  );
};

export const isWithinMaxAge = (createdAt: Date, now: number = Date.now()): boolean =>
  now - createdAt.getTime() < DELIVERY_MAX_AGE_MS;

export const LAST_ERROR_MAX_LENGTH = 1000;

export type DeliveryFailureDecision =
  | { action: 'reschedule'; delayMs: number }
  | { action: 'retry'; delayMs: number }
  | { action: 'reauth' }
  | { action: 'dead' };

export const getBackoffDelayMs = (attempts: number): number =>
  DELIVERY_BACKOFF_MS[Math.min(Math.max(attempts, 1), DELIVERY_BACKOFF_MS.length) - 1];

export const classifyDeliveryFailure = (
  error: unknown,
  attempts: number,
  maxAttempts: number = DELIVERY_MAX_ATTEMPTS
): DeliveryFailureDecision => {
  if (isUnsafeUrlError(error)) return { action: 'dead' };

  const status = getProviderStatus(error);

  if (status === HttpStatus.TOO_MANY_REQUESTS) {
    return { action: 'reschedule', delayMs: clampRateLimitDelayMs(getRetryAfterSeconds(error)) };
  }

  if (status === HttpStatus.UNAUTHORIZED) return { action: 'reauth' };

  const isRetryable =
    status === null ||
    status >= HttpStatus.INTERNAL_SERVER_ERROR ||
    status === HttpStatus.REQUEST_TIMEOUT ||
    status === HttpStatus.CONFLICT;
  if (!isRetryable) return { action: 'dead' };

  if (attempts >= maxAttempts) return { action: 'dead' };

  return { action: 'retry', delayMs: getBackoffDelayMs(attempts) };
};

export const describeDeliveryError = (error: unknown): string => {
  const message =
    isProviderError(error) || isUnsafeUrlError(error)
      ? error.message
      : error instanceof Error
        ? `Unexpected error: ${error.name}`
        : 'Unexpected error';
  return message.slice(0, LAST_ERROR_MAX_LENGTH);
};

export const getErrorStatus = (error: unknown): number | null => getProviderStatus(error);

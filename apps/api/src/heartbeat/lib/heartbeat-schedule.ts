import { BadRequestException } from '@nestjs/common';
import { CronTime } from 'cron';
import { randomBytes } from 'crypto';
import {
  HeartbeatConfig,
  MAX_HEARTBEAT_GRACE_SECONDS,
  MAX_HEARTBEAT_PERIOD_SECONDS,
  MIN_HEARTBEAT_GRACE_SECONDS,
  MIN_HEARTBEAT_PERIOD_SECONDS,
} from '@statter/utils';

/** Heartbeat ping tokens start with this, so a leaked URL is recognisable. */
export const HEARTBEAT_TOKEN_PREFIX = 'hb';

const TOKEN_SECRET_BYTES = 32;

/**
 * Mints a ping token. 32 random bytes is well past guessing range, and the
 * base64url alphabet survives being pasted into a URL, a shell and CI secrets.
 */
export const generateHeartbeatToken = (): string =>
  `${HEARTBEAT_TOKEN_PREFIX}_${randomBytes(TOKEN_SECRET_BYTES).toString('base64url')}`;

/** Throws a 400 when the expression is not a parseable 5/6-field cron. */
export const assertValidCronExpression = (expression: string): void => {
  try {
    // The constructor parses and validates; an invalid field throws.
    new CronTime(expression);
  } catch {
    throw new BadRequestException('config.cronExpression is not a valid cron expression');
  }
};

/**
 * The first moment the expression fires strictly after `from`, as a JS Date.
 * Returns null when the expression cannot be parsed (already rejected at write
 * time, so this only guards against corrupt rows).
 */
export const nextCronFireAfter = (expression: string, from: Date): Date | null => {
  try {
    return new CronTime(expression).getNextDateFrom(from).toJSDate();
  } catch {
    return null;
  }
};

/**
 * The instant after which a heartbeat is considered down: its expected arrival
 * plus the grace period. Measured from the last ping, or from creation when the
 * monitor has never pinged (so a job that never ran is still caught).
 *
 * Returns null for a cron config whose expression is unparseable — the caller
 * then skips the monitor rather than opening a bogus incident.
 */
export const computeHeartbeatDeadline = (params: {
  config: HeartbeatConfig;
  lastPingAt: Date | null;
  createdAt: Date;
}): Date | null => {
  const base = params.lastPingAt ?? params.createdAt;
  const graceMs = (params.config.gracePeriodSeconds ?? 0) * 1000;

  if (params.config.cronExpression) {
    const nextFire = nextCronFireAfter(params.config.cronExpression, base);
    return nextFire ? new Date(nextFire.getTime() + graceMs) : null;
  }

  const periodSeconds = params.config.expectedPeriodSeconds;
  if (typeof periodSeconds !== 'number') return null;

  return new Date(base.getTime() + periodSeconds * 1000 + graceMs);
};

/**
 * Validates and normalises a heartbeat config, generating a ping token when one
 * is not already present (a fresh monitor). Exactly one of
 * `expectedPeriodSeconds` / `cronExpression` must describe the schedule.
 */
export const normalizeHeartbeatConfig = (
  raw: Record<string, unknown> | undefined,
  existingToken?: string | null
): HeartbeatConfig => {
  const config = raw ?? {};
  const hasPeriod =
    config.expectedPeriodSeconds !== undefined && config.expectedPeriodSeconds !== null;
  const hasCron =
    typeof config.cronExpression === 'string' && config.cronExpression.trim().length > 0;

  if (hasPeriod === hasCron) {
    throw new BadRequestException(
      'A heartbeat needs exactly one of config.expectedPeriodSeconds or config.cronExpression'
    );
  }

  const gracePeriodSeconds = assertGrace(config.gracePeriodSeconds);
  const token =
    typeof config.pingToken === 'string' && config.pingToken.length > 0
      ? config.pingToken
      : (existingToken ?? generateHeartbeatToken());

  if (hasCron) {
    const cronExpression = (config.cronExpression as string).trim();
    assertValidCronExpression(cronExpression);
    return { cronExpression, gracePeriodSeconds, pingToken: token };
  }

  const expectedPeriodSeconds = assertPeriod(config.expectedPeriodSeconds);
  return { expectedPeriodSeconds, gracePeriodSeconds, pingToken: token };
};

const assertPeriod = (value: unknown): number => {
  const seconds = typeof value === 'number' ? value : Number(value);
  if (
    !Number.isInteger(seconds) ||
    seconds < MIN_HEARTBEAT_PERIOD_SECONDS ||
    seconds > MAX_HEARTBEAT_PERIOD_SECONDS
  ) {
    throw new BadRequestException(
      `config.expectedPeriodSeconds must be an integer between ${MIN_HEARTBEAT_PERIOD_SECONDS} and ${MAX_HEARTBEAT_PERIOD_SECONDS}`
    );
  }
  return seconds;
};

const assertGrace = (value: unknown): number => {
  const seconds = value === undefined || value === null ? 0 : Number(value);
  if (
    !Number.isInteger(seconds) ||
    seconds < MIN_HEARTBEAT_GRACE_SECONDS ||
    seconds > MAX_HEARTBEAT_GRACE_SECONDS
  ) {
    throw new BadRequestException(
      `config.gracePeriodSeconds must be an integer between ${MIN_HEARTBEAT_GRACE_SECONDS} and ${MAX_HEARTBEAT_GRACE_SECONDS}`
    );
  }
  return seconds;
};

import { isIP } from 'net';
import { CheckJobPayload, CheckResultPayload, DatabaseConfig, isNumber } from '@statter/utils';
import { BlockedTargetError, resolvePublicTarget } from './resolve-public-target';

export interface DatabaseProbeTarget {
  address: string;
  servername: string | undefined;
  config: DatabaseConfig;
  timeoutMs: number;
}

export type DatabaseProbe = (target: DatabaseProbeTarget) => Promise<void>;

const MAX_ERROR_LENGTH = 500;

class ProbeTimeoutError extends Error {}

const TIMEOUT_CODES = new Set(['ETIMEDOUT', 'ETIMEOUT', 'ESOCKETTIMEDOUT']);

const isTimeoutError = (error: unknown): boolean => {
  if (error instanceof ProbeTimeoutError) return true;
  const err = error as { code?: string; message?: string };
  if (err.code && TIMEOUT_CODES.has(err.code)) return true;
  return /timeout|timed out/i.test(err.message ?? '');
};

export const sanitizeErrorMessage = (message: string, password: string | undefined): string => {
  let sanitized = message.replace(/(\/\/[^:/@\s]*:)[^@\s]*@/g, '$1***@');
  if (password && password.length >= 3) {
    sanitized = sanitized.split(password).join('***');
  }
  return sanitized.length > MAX_ERROR_LENGTH
    ? `${sanitized.slice(0, MAX_ERROR_LENGTH)}…`
    : sanitized;
};

const withTimeout = <T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> => {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new ProbeTimeoutError(`${label} check timed out`)), timeoutMs);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
};

export const runDatabaseCheck = async (
  job: CheckJobPayload,
  label: string,
  allowPrivateTargets: boolean,
  probe: DatabaseProbe
): Promise<CheckResultPayload> => {
  const startedAt = Date.now();
  const config = (job.config ?? {}) as Partial<DatabaseConfig>;
  const { host, port } = config;

  if (!host || !port) {
    return buildResult(job, startedAt, 'down', null, `${label} monitor missing host/port config`);
  }

  if (config.passwordUnreadable) {
    return buildResult(
      job,
      startedAt,
      'down',
      null,
      'Stored password could not be decrypted — re-enter it in the monitor settings'
    );
  }

  try {
    await withTimeout(
      (async () => {
        const address = await resolvePublicTarget(host, allowPrivateTargets);
        await probe({
          address,
          servername: isIP(host) ? undefined : host,
          config: config as DatabaseConfig,
          timeoutMs: job.timeoutMs,
        });
      })(),
      job.timeoutMs,
      label
    );
  } catch (error) {
    const message = sanitizeErrorMessage(
      (error as Error)?.message || String(error),
      config.password
    );

    if (error instanceof BlockedTargetError) {
      return buildResult(job, startedAt, 'down', null, message);
    }

    return buildResult(
      job,
      startedAt,
      isTimeoutError(error) ? 'timeout' : 'down',
      null,
      `${label}: ${message}`
    );
  }

  const latencyMs = Date.now() - startedAt;
  const isDegraded = isNumber(job.degradedThresholdMs) && latencyMs > job.degradedThresholdMs;

  return buildResult(
    job,
    startedAt,
    isDegraded ? 'degraded' : 'up',
    latencyMs,
    isDegraded
      ? `${label} check too slow: ${latencyMs}ms (threshold: ${job.degradedThresholdMs}ms)`
      : null
  );
};

const buildResult = (
  job: CheckJobPayload,
  startedAt: number,
  status: CheckResultPayload['status'],
  latencyMs: number | null,
  errorMessage: string | null
): CheckResultPayload => ({
  monitorId: job.monitorId,
  checkedAt: new Date().toISOString(),
  region: job.region,
  status,
  statusCode: null,
  latencyMs: latencyMs ?? Date.now() - startedAt,
  responseSizeBytes: null,
  errorMessage,
});

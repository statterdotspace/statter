export type DnsRecordType = 'A' | 'AAAA' | 'CNAME' | 'MX' | 'TXT' | 'NS';

export type KeywordMode = 'contains' | 'not_contains';

export interface HttpConfig {
  keyword?: string;
  keywordMode?: KeywordMode;
  [key: string]: unknown;
}

export const KEYWORD_MODES: readonly KeywordMode[] = ['contains', 'not_contains'];
export const MAX_KEYWORD_SCAN_BYTES = 1024 * 1024;

export interface TcpConfig {
  host: string;
  port: number;
  [key: string]: unknown;
}

export interface DnsConfig {
  hostname: string;
  recordType: DnsRecordType;
  expectedValue?: string;
  [key: string]: unknown;
}

export interface SslConfig {
  host: string;
  port: number;
  /**
   * Single legacy threshold. Kept so monitors created before escalating
   * warnings keep behaving the same; `warnThresholds` supersedes it.
   */
  warnDays?: number;
  /**
   * Escalating expiry warnings, in days remaining. Each threshold fires once,
   * with its own severity — the early ones nudge, the last ones page.
   */
  warnThresholds?: number[];
  /**
   * Expected SHA-256 fingerprint for self-signed or internal certificates.
   * When set, an unexpected certificate raises an alert instead of failing
   * validation.
   */
  pinnedFingerprint?: string;
  /** Skip the extra HEAD request used to detect HSTS. */
  skipHsts?: boolean;
  [key: string]: unknown;
}

/**
 * A heartbeat monitor is a dead man's switch: an external job (a nightly
 * backup, a cron task, a queue worker) pings Statter when it finishes, and an
 * incident opens when the ping fails to arrive in time. There is nothing to
 * poll, so the "schedule" is the shape of the expected ping instead.
 */
export interface HeartbeatConfig {
  /**
   * How often a ping is expected, in seconds. Mutually exclusive with
   * `cronExpression` — exactly one of the two describes the schedule.
   */
  expectedPeriodSeconds?: number;
  /**
   * A 5-field cron expression describing when pings are expected, for jobs on
   * an irregular schedule. Mutually exclusive with `expectedPeriodSeconds`.
   */
  cronExpression?: string;
  /**
   * Slack after the deadline before the monitor is considered down — absorbs
   * a job that runs a little late without opening an incident.
   */
  gracePeriodSeconds: number;
  /**
   * The secret that authenticates a ping. Also mirrored into the searchable
   * `monitors.ping_token` column; the URL carrying it is the credential.
   */
  pingToken: string;
  [key: string]: unknown;
}

export type MonitorConfig = HttpConfig | TcpConfig | DnsConfig | SslConfig | HeartbeatConfig;

/** Default slack after a heartbeat deadline before an incident opens. */
export const DEFAULT_HEARTBEAT_GRACE_SECONDS = 60;

/** Bounds for a heartbeat's expected period (10s … 30 days). */
export const MIN_HEARTBEAT_PERIOD_SECONDS = 10;
export const MAX_HEARTBEAT_PERIOD_SECONDS = 30 * 24 * 60 * 60;

/** Bounds for a heartbeat's grace period (0 … 7 days). */
export const MIN_HEARTBEAT_GRACE_SECONDS = 0;
export const MAX_HEARTBEAT_GRACE_SECONDS = 7 * 24 * 60 * 60;

/** True when the config describes a period-based (non-cron) heartbeat. */
export const isPeriodHeartbeat = (
  config: Pick<HeartbeatConfig, 'expectedPeriodSeconds' | 'cronExpression'>
): boolean =>
  typeof config.expectedPeriodSeconds === 'number' && !config.cronExpression;

export const DEFAULT_SSL_PORT = 443;
export const DEFAULT_SSL_WARN_DAYS = 30;

/** Escalating expiry warnings, worst-last, as promised on the marketing site. */
export const DEFAULT_SSL_WARN_THRESHOLDS: readonly number[] = [30, 14, 7, 1];

/**
 * Resolve the threshold ladder for a monitor: the explicit list when present,
 * the legacy single value when only that was configured, defaults otherwise.
 * Always returned descending so the first match is the widest warning.
 */
export const getSslWarnThresholds = (config: Partial<SslConfig>): number[] => {
  const configured =
    config.warnThresholds && config.warnThresholds.length > 0
      ? config.warnThresholds
      : config.warnDays != null
        ? [config.warnDays]
        : [...DEFAULT_SSL_WARN_THRESHOLDS];

  return [...new Set(configured.filter((day) => Number.isFinite(day) && day >= 0))].sort(
    (a, b) => b - a
  );
};

export const DNS_RECORD_TYPES: readonly DnsRecordType[] = [
  'A',
  'AAAA',
  'CNAME',
  'MX',
  'TXT',
  'NS',
];

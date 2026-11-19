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
  warnDays?: number;
  warnThresholds?: number[];
  pinnedFingerprint?: string;
  skipHsts?: boolean;
  [key: string]: unknown;
}

export interface PingConfig {
  host: string;
  packets?: number;
  packetLossThresholdPct?: number;
  [key: string]: unknown;
}

export interface HeartbeatConfig {
  expectedPeriodSeconds?: number;
  cronExpression?: string;
  gracePeriodSeconds: number;
  pingToken: string;
  [key: string]: unknown;
}

export type MonitorConfig =
  | HttpConfig
  | TcpConfig
  | DnsConfig
  | SslConfig
  | PingConfig
  | HeartbeatConfig;

export const DEFAULT_HEARTBEAT_GRACE_SECONDS = 60;

export const MIN_HEARTBEAT_PERIOD_SECONDS = 10;
export const MAX_HEARTBEAT_PERIOD_SECONDS = 30 * 24 * 60 * 60;

export const MIN_HEARTBEAT_GRACE_SECONDS = 0;
export const MAX_HEARTBEAT_GRACE_SECONDS = 7 * 24 * 60 * 60;

export const isPeriodHeartbeat = (
  config: Pick<HeartbeatConfig, 'expectedPeriodSeconds' | 'cronExpression'>
): boolean => typeof config.expectedPeriodSeconds === 'number' && !config.cronExpression;

export const DEFAULT_SSL_PORT = 443;
export const DEFAULT_SSL_WARN_DAYS = 30;

export const DEFAULT_SSL_WARN_THRESHOLDS: readonly number[] = [30, 14, 7, 1];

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

export const DNS_RECORD_TYPES: readonly DnsRecordType[] = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS'];

export const DEFAULT_PING_PACKETS = 4;

export const MIN_PING_PACKETS = 1;
export const MAX_PING_PACKETS = 10;

export const DEFAULT_PING_PACKET_LOSS_THRESHOLD_PCT = 25;

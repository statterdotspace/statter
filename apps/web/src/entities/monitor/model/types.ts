import type { Check } from '@/entities/check';

export type MonitorType = 'http' | 'https' | 'tcp' | 'ping' | 'dns' | 'ssl' | 'heartbeat';
export type MonitorRegion = 'eu' | 'ua' | 'us' | 'asia';
export type MonitorStatus = 'active' | 'paused' | 'disabled';

/** Deployment stage a monitor watches — one of the routing conditions. */
export type MonitorEnvironment = 'production' | 'staging' | 'development';

/**
 * A ceiling on a response-time percentile, enforced like an outage: broken for
 * `forConsecutiveChecks` in a row and an incident opens.
 */
export interface LatencyBudget {
  enabled: boolean;
  percentile: 50 | 75 | 90 | 95 | 99;
  thresholdMs: number;
  forConsecutiveChecks: number;
}

export type DnsRecordType = 'A' | 'AAAA' | 'CNAME' | 'MX' | 'TXT' | 'NS';

export type KeywordMode = 'contains' | 'not_contains';

export interface HttpMonitorConfig {
  keyword?: string;
  keywordMode?: KeywordMode;
  [key: string]: unknown;
}

export interface TcpMonitorConfig {
  host: string;
  port: number;
  [key: string]: unknown;
}

export interface DnsMonitorConfig {
  hostname: string;
  recordType: DnsRecordType;
  expectedValue?: string;
  [key: string]: unknown;
}

export interface SslMonitorConfig {
  host: string;
  port: number;
  /** Legacy single threshold; `warnThresholds` supersedes it. */
  warnDays?: number;
  /** Escalating expiry warnings, in days remaining. */
  warnThresholds?: number[];
  /** Expected SHA-256 for self-signed or internal certificates. */
  pinnedFingerprint?: string;
  [key: string]: unknown;
}

/**
 * A heartbeat monitor is a dead man's switch: an external job pings Statter on
 * success, and an incident opens when the ping fails to arrive in time. The
 * schedule is `expectedPeriodSeconds` XOR `cronExpression`.
 */
export interface HeartbeatMonitorConfig {
  expectedPeriodSeconds?: number;
  cronExpression?: string;
  gracePeriodSeconds?: number;
  /** The secret carried in the ping URL. Returned so the UI can show it. */
  pingToken?: string;
  [key: string]: unknown;
}

export type MonitorConfig =
  | HttpMonitorConfig
  | TcpMonitorConfig
  | DnsMonitorConfig
  | SslMonitorConfig
  | HeartbeatMonitorConfig;

export interface Monitor {
  id: string;
  workspaceId: string;
  createdById?: string;
  name: string;
  description?: string;
  url?: string | null;
  domain?: string | null;
  parentId?: string | null;
  type: MonitorType;
  /** Every region this monitor is checked from, in parallel. */
  regions: MonitorRegion[];
  intervalSeconds: number;
  failureThreshold: number;
  recoveryThreshold: number;
  timeoutMs: number;
  expectedStatus?: number | null;
  status: MonitorStatus;
  sloTargetPct: number;
  environment: MonitorEnvironment;
  /** Free-form labels used by notification routing rules. */
  tags: string[];
  latencyBudget: LatencyBudget | null;
  config?: MonitorConfig | null;
  lastCheckAt?: string;
  lastStatus?: string;
  lastLatencyMs?: number;
  sslExpiresAt?: string;
  /** Heartbeat monitors only: when the last successful ping arrived. */
  lastPingAt?: string | null;
  createdAt: string;
  updatedAt: string;
  lastCheck: Check | null;
  uptime30dPct: number | null;
}

export interface MonitorPeriodStat {
  period: string;
  uptimePct: number;
  downtimeSeconds: number;
  incidents: number;
  longestSeconds: number;
  avgSeconds: number;
}

export interface MonitorDailyUptime {
  day: string;
  uptimePct: number;
  downtimeSeconds: number;
  daySeconds: number;
  hasData: boolean;
}

export interface MonitorCurrentStatus {
  status: 'up' | 'down';
  since: string;
}

export interface MonitorUptimeSummary {
  current: MonitorCurrentStatus;
  periods: MonitorPeriodStat[];
  daily: MonitorDailyUptime[];
}

export interface MonitorListQuery {
  page?: number;
  perPage?: number;
  tagId?: string;
  search?: string;
  sortBy?: 'createdAt' | 'updatedAt' | 'name' | 'lastCheckAt';
  sortOrder?: 'ASC' | 'DESC';
  status?: MonitorStatus;
  type?: MonitorType;
  region?: MonitorRegion;
}

export interface CreateMonitorPayload {
  name: string;
  description?: string;
  url?: string;
  parentId?: string | null;
  type: MonitorType;
  regions: MonitorRegion[];
  intervalSeconds?: number;
  failureThreshold?: number;
  recoveryThreshold?: number;
  timeoutMs?: number;
  expectedStatus?: number;
  status?: MonitorStatus;
  sloTargetPct?: number;
  environment?: MonitorEnvironment;
  tags?: string[];
  latencyBudget?: LatencyBudget | null;
  config?: MonitorConfig;
}

export interface UpdateMonitorPayload {
  name?: string;
  description?: string;
  url?: string;
  parentId?: string | null;
  type?: MonitorType;
  regions?: MonitorRegion[];
  intervalSeconds?: number;
  failureThreshold?: number;
  recoveryThreshold?: number;
  timeoutMs?: number;
  expectedStatus?: number;
  status?: MonitorStatus;
  sloTargetPct?: number;
  environment?: MonitorEnvironment;
  tags?: string[];
  latencyBudget?: LatencyBudget | null;
  config?: MonitorConfig;
}

/** Check status as the API reports it on a region's last check. */
export type RegionCheckStatus = 'up' | 'down' | 'degraded' | 'timeout';

/** What one region currently thinks of a monitor. */
export interface MonitorRegionState {
  region: MonitorRegion;
  lastStatus: RegionCheckStatus | null;
  lastCheckedAt: string | null;
  lastLatencyMs: number | null;
  consecutiveFailures: number;
  consecutiveSuccesses: number;
  /** True when this region has met its own failure threshold — it votes "down". */
  isDown: boolean;
  firstFailureAt: string | null;
}

export interface MonitorRegionsState {
  states: MonitorRegionState[];
  /** How many regions must agree before an incident opens. */
  requiredConfirmations: number;
  downCount: number;
}

/** What the workspace's plan allows when picking regions. */
export interface MonitorRegionCapabilities {
  /** How many regions one monitor may be checked from. 1 = single region only. */
  maxRegions: number;
  availableRegions: MonitorRegion[];
  /** The workspace policy, or null when it is left at the default. */
  requiredRegionConfirmations: number | null;
}

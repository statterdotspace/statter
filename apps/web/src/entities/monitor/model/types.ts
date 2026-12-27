import type { MonitorRegionId } from '@statter/utils';
import type { Check } from '@/entities/check';

export type DatabaseMonitorType = 'postgres' | 'mysql' | 'mongodb' | 'redis';
export type MonitorType =
  'http' | 'https' | 'tcp' | 'ping' | 'dns' | 'ssl' | 'heartbeat' | DatabaseMonitorType;
export type MonitorRegion = MonitorRegionId;
export type MonitorStatus = 'active' | 'paused' | 'disabled';

/**
 * What a monitor looks like at a glance: its configured status, and for an
 * active one, what the latest check said. Only `down`/`degraded` draw attention.
 */
export type MonitorHealth = 'up' | 'degraded' | 'down' | 'pending' | 'paused' | 'disabled';

export type MonitorEnvironment = 'production' | 'staging' | 'development';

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
  warnDays?: number;
  warnThresholds?: number[];
  pinnedFingerprint?: string;
  [key: string]: unknown;
}

export interface PingMonitorConfig {
  host: string;
  packets?: number;
  packetLossThresholdPct?: number;
  [key: string]: unknown;
}
export interface HeartbeatMonitorConfig {
  expectedPeriodSeconds?: number;
  cronExpression?: string;
  gracePeriodSeconds?: number;
  pingToken?: string;
  [key: string]: unknown;
}

export interface DatabaseMonitorConfig {
  host: string;
  port: number;
  username?: string;
  password?: string | null;
  database?: string;
  authSource?: string;
  db?: number;
  tls?: boolean;
  tlsSkipVerify?: boolean;
  hasPassword?: boolean;
  [key: string]: unknown;
}

export type MonitorConfig =
  | DatabaseMonitorConfig
  | HttpMonitorConfig
  | TcpMonitorConfig
  | DnsMonitorConfig
  | SslMonitorConfig
  | PingMonitorConfig
  | HeartbeatMonitorConfig;

/** Public profile of whoever created the monitor; only the list endpoint fills it. */
export interface MonitorCreator {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string | null;
  avatarUrl?: string | null;
}

export interface Monitor {
  id: string;
  workspaceId: string;
  createdById?: string;
  createdBy?: MonitorCreator | null;
  name: string;
  description?: string;
  url?: string | null;
  domain?: string | null;
  parentId?: string | null;
  type: MonitorType;
  regions: MonitorRegion[];
  intervalSeconds: number;
  failureThreshold: number;
  recoveryThreshold: number;
  timeoutMs: number;
  expectedStatus?: number | null;
  status: MonitorStatus;
  sloTargetPct: number;
  environment: MonitorEnvironment;
  tags: string[];
  latencyBudget: LatencyBudget | null;
  config?: MonitorConfig | null;
  lastCheckAt?: string;
  lastStatus?: string;
  lastLatencyMs?: number;
  sslExpiresAt?: string;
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

export type RegionCheckStatus = 'up' | 'down' | 'degraded' | 'timeout';

export interface MonitorRegionState {
  region: MonitorRegion;
  lastStatus: RegionCheckStatus | null;
  lastCheckedAt: string | null;
  lastLatencyMs: number | null;
  consecutiveFailures: number;
  consecutiveSuccesses: number;
  isDown: boolean;
  firstFailureAt: string | null;
}

export interface MonitorRegionsState {
  states: MonitorRegionState[];
  requiredConfirmations: number;
  downCount: number;
}

export interface MonitorRegionCapabilities {
  maxRegions: number;
  availableRegions: MonitorRegion[];
  requiredRegionConfirmations: number | null;
}

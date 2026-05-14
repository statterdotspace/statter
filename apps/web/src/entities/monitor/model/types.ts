import type { Check } from '@/entities/check';

export type MonitorType = 'http' | 'https' | 'tcp' | 'ping' | 'dns' | 'ssl';
export type MonitorRegion = 'eu' | 'ua' | 'us' | 'asia';
export type MonitorStatus = 'active' | 'paused' | 'disabled';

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
  warnDays: number;
  [key: string]: unknown;
}

export type MonitorConfig =
  | HttpMonitorConfig
  | TcpMonitorConfig
  | DnsMonitorConfig
  | SslMonitorConfig;

export interface Monitor {
  id: string;
  workspaceId: string;
  projectId: string;
  createdById?: string;
  name: string;
  description?: string;
  url?: string | null;
  domain?: string | null;
  type: MonitorType;
  region: MonitorRegion;
  intervalSeconds: number;
  timeoutMs: number;
  expectedStatus?: number | null;
  status: MonitorStatus;
  sloTargetPct: number;
  config?: MonitorConfig | null;
  lastCheckAt?: string;
  lastStatus?: string;
  lastLatencyMs?: number;
  sslExpiresAt?: string;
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
  projectId?: string;
  search?: string;
  sortBy?: 'createdAt' | 'updatedAt' | 'name' | 'lastCheckAt';
  sortOrder?: 'ASC' | 'DESC';
  status?: MonitorStatus;
  type?: MonitorType;
  region?: MonitorRegion;
}

export interface CreateMonitorPayload {
  projectId: string;
  name: string;
  description?: string;
  url?: string;
  type: MonitorType;
  region: MonitorRegion;
  intervalSeconds?: number;
  timeoutMs?: number;
  expectedStatus?: number;
  status?: MonitorStatus;
  sloTargetPct?: number;
  config?: MonitorConfig;
}

export interface UpdateMonitorPayload {
  name?: string;
  description?: string;
  url?: string;
  type?: MonitorType;
  region?: MonitorRegion;
  intervalSeconds?: number;
  timeoutMs?: number;
  expectedStatus?: number;
  status?: MonitorStatus;
  sloTargetPct?: number;
  config?: MonitorConfig;
}

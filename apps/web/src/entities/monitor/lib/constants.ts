import type {
  CreateMonitorPayload,
  MonitorEnvironment,
  MonitorRegion,
  MonitorStatus,
  MonitorType,
} from '../model/types';

export const monitorTypeOptions: MonitorType[] = [
  'https',
  'http',
  'tcp',
  'dns',
  'ssl',
  'ping',
  'heartbeat',
  'postgres',
  'mysql',
  'mongodb',
  'redis',
];
export const monitorTypeLabel: Record<MonitorType, string> = {
  https: 'HTTPS',
  http: 'HTTP',
  tcp: 'TCP',
  dns: 'DNS',
  ssl: 'SSL',
  ping: 'Ping',
  heartbeat: 'Heartbeat',
  postgres: 'PostgreSQL',
  mysql: 'MySQL',
  mongodb: 'MongoDB',
  redis: 'Redis',
};

/** One-line explanation of what each monitor type actually checks. */
export const monitorTypeDescription: Record<MonitorType, string> = {
  https: 'Request a URL over HTTPS and validate the response',
  http: 'Request a URL over plain HTTP and validate the response',
  tcp: 'Open a TCP connection to a host and port',
  dns: 'Resolve a DNS record and optionally match its value',
  ssl: 'Inspect a TLS certificate and warn before it expires',
  ping: 'Send ICMP echo requests and measure packet loss',
  heartbeat: 'Wait for your job to ping us on a schedule',
  postgres: 'Connect, authenticate and run SELECT 1',
  mysql: 'Connect, authenticate and run SELECT 1',
  mongodb: 'Connect, authenticate and run a ping command',
  redis: 'Connect, authenticate and send PING',
};

export const databaseMonitorTypes: MonitorType[] = ['postgres', 'mysql', 'mongodb', 'redis'];

export const isDatabaseMonitor = (type: MonitorType): boolean =>
  databaseMonitorTypes.includes(type);

export const dnsRecordTypeOptions = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS'] as const;
export const keywordModeOptions = [
  { value: 'contains', label: 'Must contain' },
  { value: 'not_contains', label: 'Must NOT contain' },
] as const;
export const monitorRegionOptions: MonitorRegion[] = ['eu', 'ua', 'us', 'asia'];
export const monitorStatusOptions: MonitorStatus[] = ['active', 'paused', 'disabled'];

export const monitorEnvironmentOptions: MonitorEnvironment[] = [
  'production',
  'staging',
  'development',
];

export const monitorEnvironmentLabel: Record<MonitorEnvironment, string> = {
  production: 'Production',
  staging: 'Staging',
  development: 'Development',
};

export const monitorEnvironmentClass: Record<MonitorEnvironment, string> = {
  production: 'border-rose-200 bg-rose-50 text-rose-700',
  staging: 'border-amber-200 bg-amber-50 text-amber-700',
  development: 'border-sky-200 bg-sky-50 text-sky-700',
};

/** Percentiles a latency budget may be enforced on. */
export const latencyBudgetPercentileOptions = [50, 75, 90, 95, 99] as const;

export const monitorStatusClass: Record<MonitorStatus, string> = {
  active: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  paused: 'border-yellow-200 bg-yellow-50 text-yellow-700',
  disabled: 'border-neutral-200 bg-neutral-100 text-neutral-600',
};

export const createMonitorDefaults: CreateMonitorPayload = {
  name: '',
  description: '',
  url: '',
  parentId: null,
  type: 'https',
  regions: ['eu'],
  intervalSeconds: 60,
  failureThreshold: 3,
  recoveryThreshold: 3,
  timeoutMs: 10000,
  expectedStatus: 200,
  status: 'active',
  sloTargetPct: 99.9,
  environment: 'production',
  tags: [],
  latencyBudget: null,
  config: {},
};

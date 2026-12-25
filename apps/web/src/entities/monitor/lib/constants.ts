import { Database, Globe, HeartPulse, Lock, Network, Radio, Route, Zap } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type {
  CreateMonitorPayload,
  MonitorEnvironment,
  MonitorHealth,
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

/** The single source of truth for how a monitor type is pictured. Pair with `monitorTypeLabel`. */
export const monitorTypeIcon: Record<MonitorType, LucideIcon> = {
  https: Globe,
  http: Globe,
  tcp: Network,
  dns: Route,
  ssl: Lock,
  ping: Radio,
  heartbeat: HeartPulse,
  postgres: Database,
  mysql: Database,
  mongodb: Database,
  redis: Zap,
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

/** Dot + text colours of the compact status indicator; calm unless something is wrong. */
export const monitorHealthMeta: Record<
  MonitorHealth,
  { label: string; dotClass: string; textClass: string }
> = {
  up: { label: 'Up', dotClass: 'bg-emerald-500', textClass: 'text-muted-foreground' },
  degraded: {
    label: 'Degraded',
    dotClass: 'bg-amber-500',
    textClass: 'text-amber-700 dark:text-amber-400',
  },
  down: { label: 'Down', dotClass: 'bg-destructive', textClass: 'text-destructive' },
  pending: {
    label: 'Pending',
    dotClass: 'bg-muted-foreground/40',
    textClass: 'text-muted-foreground',
  },
  paused: { label: 'Paused', dotClass: 'bg-amber-400/70', textClass: 'text-muted-foreground' },
  disabled: {
    label: 'Disabled',
    dotClass: 'bg-muted-foreground/30',
    textClass: 'text-muted-foreground/70',
  },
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

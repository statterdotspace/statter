import type { MonitorType } from '@/entities';
import type { MonitorFormValues } from './types';

export type MonitorPanelId = 'check' | 'reliability' | 'latency' | 'dependency';

export const monitorPanelIds: MonitorPanelId[] = ['check', 'reliability', 'latency', 'dependency'];

export const monitorPanelFields: Record<MonitorPanelId, (keyof MonitorFormValues)[]> = {
  check: ['expectedStatus', 'config'],
  reliability: ['timeoutMs', 'failureThreshold', 'recoveryThreshold', 'sloTargetPct'],
  latency: ['latencyBudget'],
  dependency: ['parentId', 'status'],
};

export const monitorCheckPanelTitle: Record<MonitorType, string | null> = {
  https: 'Response',
  http: 'Response',
  dns: 'Record match',
  ssl: 'Certificate',
  ping: 'Packets',
  heartbeat: 'Grace period',
  tcp: null,
  postgres: 'Connection',
  mysql: 'Connection',
  mongodb: 'Connection',
  redis: 'Connection',
};

export const monitorCheckPanelDescription: Record<MonitorType, string> = {
  https: 'What the response has to look like for the check to pass.',
  http: 'What the response has to look like for the check to pass.',
  dns: 'Optionally require the record to resolve to an exact value.',
  ssl: 'Which port we inspect, and how early we warn before expiry.',
  ping: 'How many echo requests we send, and how much loss is tolerated.',
  heartbeat: 'How much slack a late job gets before an incident opens.',
  tcp: '',
  postgres: 'Whether we connect over TLS, and how strictly the certificate is checked.',
  mysql: 'Database to select, TLS, and how strictly the certificate is checked.',
  mongodb: 'Where the user authenticates, TLS, and how strictly the certificate is checked.',
  redis: 'Logical database, TLS, and how strictly the certificate is checked.',
};

export const monitorPanelTitle: Record<Exclude<MonitorPanelId, 'check'>, string> = {
  reliability: 'Reliability',
  latency: 'Latency budget',
  dependency: 'Dependency',
};

export const monitorPanelDescription: Record<Exclude<MonitorPanelId, 'check'>, string> = {
  reliability: 'How long we wait, and how many checks have to agree before we act.',
  latency: 'Treat a service that answers too slowly as an outage.',
  dependency: 'Suppress this monitor while an upstream one is already failing.',
};

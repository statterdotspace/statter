import { ENV_CONFIG } from '@/shared/config';
import type {
  DnsMonitorConfig,
  HeartbeatMonitorConfig,
  Monitor,
  MonitorCreator,
  MonitorHealth,
  SslMonitorConfig,
  TcpMonitorConfig,
} from '../model/types';

export const getMonitorTarget = (monitor: Pick<Monitor, 'type' | 'url' | 'config'>): string => {
  const config = monitor.config as
    | (TcpMonitorConfig & DnsMonitorConfig & SslMonitorConfig)
    | null
    | undefined;

  switch (monitor.type) {
    case 'http':
    case 'https':
      return monitor.url ?? '';
    case 'tcp':
      return config?.host && config?.port ? `${config.host}:${config.port}` : '';
    case 'ssl':
      return config?.host ? `${config.host}:${config.port ?? 443}` : '';
    case 'dns':
      return config?.hostname
        ? `${config.hostname} (${config.recordType ?? '?'})`
        : '';
    case 'ping':
      return config?.host ?? '';
    case 'postgres':
    case 'mysql':
    case 'mongodb':
    case 'redis':
      return config?.host && config?.port ? `${config.host}:${config.port}` : '';
    case 'heartbeat':
      return getHeartbeatScheduleLabel(monitor.config as HeartbeatMonitorConfig | null | undefined);
    default:
      return monitor.url ?? '';
  }
};

/** A human-readable description of when pings are expected. */
export const getHeartbeatScheduleLabel = (
  config: HeartbeatMonitorConfig | null | undefined
): string => {
  if (!config) return '';
  if (config.cronExpression) return `cron: ${config.cronExpression}`;
  if (typeof config.expectedPeriodSeconds === 'number') {
    return `every ${formatDurationSeconds(config.expectedPeriodSeconds)}`;
  }
  return '';
};

/** The public ping URL a job calls on success: the token is the credential. */
export const getHeartbeatPingUrl = (
  config: HeartbeatMonitorConfig | null | undefined
): string | null => {
  const token = config?.pingToken;
  if (!token) return null;
  return `${ENV_CONFIG.API_URL}/heartbeats/${token}`;
};

/** A ready-to-paste curl command for the ping URL. */
export const getHeartbeatCurl = (
  config: HeartbeatMonitorConfig | null | undefined
): string | null => {
  const url = getHeartbeatPingUrl(config);
  return url ? `curl -fsS ${url}` : null;
};

/** Compact "1h 30m" / "45s" formatting for a span given in seconds. */
export const formatDurationSeconds = (totalSeconds: number): string => {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '0s';
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const parts: string[] = [];
  if (days) parts.push(`${days}d`);
  if (hours) parts.push(`${hours}h`);
  if (minutes) parts.push(`${minutes}m`);
  if (seconds && parts.length < 2) parts.push(`${seconds}s`);
  return parts.slice(0, 2).join(' ') || '0s';
};

export const getMonitorHealth = (
  monitor: Pick<Monitor, 'status' | 'lastCheck' | 'lastStatus'>
): MonitorHealth => {
  if (monitor.status === 'paused') return 'paused';
  if (monitor.status === 'disabled') return 'disabled';
  const last = monitor.lastCheck?.status ?? monitor.lastStatus;
  if (!last) return 'pending';
  if (last === 'up') return 'up';
  if (last === 'degraded') return 'degraded';
  return 'down';
};

export const isMonitorHealthAlarming = (health: MonitorHealth): boolean =>
  health === 'down' || health === 'degraded';

/** "Jane Doe", falling back to the email when the profile has no name. */
export const getMonitorCreatorName = (creator: MonitorCreator): string =>
  [creator.firstName, creator.lastName].filter(Boolean).join(' ').trim() || creator.email;

export const getMonitorCreatorInitials = (creator: MonitorCreator): string => {
  const name = getMonitorCreatorName(creator);
  const parts = name.split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
};

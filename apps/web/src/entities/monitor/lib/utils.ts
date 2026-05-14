import type {
  DnsMonitorConfig,
  Monitor,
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
    default:
      return monitor.url ?? '';
  }
};

import { BadRequestException } from '@nestjs/common';
import { MonitorType } from '@statter/database';
import { DNS_RECORD_TYPES, KEYWORD_MODES, KeywordMode } from '@statter/utils';
import { normalizeHeartbeatConfig } from '../../heartbeat/lib/heartbeat-schedule';

export function validateMonitorConfig(
  type: MonitorType,
  config: Record<string, unknown> | undefined,
  existingToken?: string | null
): Record<string, unknown> | null {
  switch (type) {
    case MonitorType.HEARTBEAT:
      return { ...normalizeHeartbeatConfig(config, existingToken) };

    case MonitorType.HTTP:
    case MonitorType.HTTPS: {
      if (!config) return null;
      const result: Record<string, unknown> = {};
      if (config.keyword !== undefined && config.keyword !== null && config.keyword !== '') {
        result.keyword = assertString(config.keyword, 'config.keyword');
        const mode = config.keywordMode ?? 'contains';
        if (typeof mode !== 'string' || !KEYWORD_MODES.includes(mode as KeywordMode)) {
          throw new BadRequestException(
            `config.keywordMode must be one of: ${KEYWORD_MODES.join(', ')}`
          );
        }
        result.keywordMode = mode;
      }
      return Object.keys(result).length > 0 ? result : null;
    }

    case MonitorType.TCP: {
      const host = assertString(config?.host, 'config.host');
      const port = assertPort(config?.port, 'config.port');
      return { host, port };
    }

    case MonitorType.DNS: {
      const hostname = assertString(config?.hostname, 'config.hostname');
      const recordType = config?.recordType;
      if (typeof recordType !== 'string' || !DNS_RECORD_TYPES.includes(recordType as never)) {
        throw new BadRequestException(
          `config.recordType must be one of: ${DNS_RECORD_TYPES.join(', ')}`
        );
      }
      const result: Record<string, unknown> = { hostname, recordType };
      if (config?.expectedValue !== undefined && config?.expectedValue !== null) {
        result.expectedValue = assertString(config.expectedValue, 'config.expectedValue');
      }
      return result;
    }

    case MonitorType.SSL: {
      const host = assertString(config?.host, 'config.host');
      const port = config?.port === undefined ? 443 : assertPort(config.port, 'config.port');
      const warnDays =
        config?.warnDays === undefined ? 30 : assertPositiveInt(config.warnDays, 'config.warnDays');
      return { host, port, warnDays };
    }

    case MonitorType.PING: {
      const host = assertString(config?.host, 'config.host');
      return { host };
    }

    default:
      return config ?? null;
  }
}

function assertString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new BadRequestException(`${field} is required and must be a non-empty string`);
  }
  return value.trim();
}

function assertPort(value: unknown, field: string): number {
  const port = typeof value === 'number' ? value : Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new BadRequestException(`${field} must be an integer between 1 and 65535`);
  }
  return port;
}

function assertPositiveInt(value: unknown, field: string): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isInteger(n) || n < 1) {
    throw new BadRequestException(`${field} must be a positive integer`);
  }
  return n;
}

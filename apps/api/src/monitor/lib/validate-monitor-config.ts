import { MonitorType } from '@statter/database';
import {
  DatabaseMonitorType,
  DEFAULT_DATABASE_PORTS,
  DEFAULT_PING_PACKET_LOSS_THRESHOLD_PCT,
  DEFAULT_PING_PACKETS,
  DNS_RECORD_TYPES,
  isBoolean,
  isEmpty,
  isNumber,
  isString,
  isUndefined,
  KEYWORD_MODES,
  KeywordMode,
  MAX_PING_PACKETS,
  MAX_REDIS_DB_INDEX,
  MIN_PING_PACKETS,
} from '@statter/utils';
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
      if (!isEmpty(config.keyword) && config.keyword !== '') {
        result.keyword = parseString(config.keyword, 'config.keyword');
        const mode = config.keywordMode ?? 'contains';
        if (!isString(mode) || !KEYWORD_MODES.includes(mode as KeywordMode)) {
          throw new Error(`config.keywordMode must be one of: ${KEYWORD_MODES.join(', ')}`);
        }
        result.keywordMode = mode;
      }
      return Object.keys(result).length > 0 ? result : null;
    }

    case MonitorType.TCP: {
      const host = parseString(config?.host, 'config.host');
      const port = parsePort(config?.port, 'config.port');
      return { host, port };
    }

    case MonitorType.DNS: {
      const hostname = parseString(config?.hostname, 'config.hostname');
      const recordType = config?.recordType;
      if (!isString(recordType) || !DNS_RECORD_TYPES.includes(recordType as never)) {
        throw new Error(`config.recordType must be one of: ${DNS_RECORD_TYPES.join(', ')}`);
      }
      const result: Record<string, unknown> = { hostname, recordType };
      if (!isEmpty(config?.expectedValue)) {
        result.expectedValue = parseString(config.expectedValue, 'config.expectedValue');
      }
      return result;
    }

    case MonitorType.SSL: {
      const host = parseString(config?.host, 'config.host');
      const port = isUndefined(config?.port) ? 443 : parsePort(config.port, 'config.port');
      const warnDays = isUndefined(config?.warnDays)
        ? 30
        : parsePositiveInt(config.warnDays, 'config.warnDays');
      return { host, port, warnDays };
    }

    case MonitorType.PING: {
      const host = parseString(config?.host, 'config.host');
      const packets = isEmpty(config?.packets)
        ? DEFAULT_PING_PACKETS
        : parseIntInRange(config.packets, 'config.packets', MIN_PING_PACKETS, MAX_PING_PACKETS);
      const packetLossThresholdPct = isEmpty(config?.packetLossThresholdPct)
        ? DEFAULT_PING_PACKET_LOSS_THRESHOLD_PCT
        : parseIntInRange(config.packetLossThresholdPct, 'config.packetLossThresholdPct', 0, 99);
      return { host, packets, packetLossThresholdPct };
    }

    case MonitorType.POSTGRES:
    case MonitorType.MYSQL:
    case MonitorType.MONGODB:
    case MonitorType.REDIS:
      return validateDatabaseConfig(type, config);

    default:
      return config ?? null;
  }
}

function validateDatabaseConfig(
  type: MonitorType,
  config: Record<string, unknown> | undefined
): Record<string, unknown> {
  const host = parseString(config?.host, 'config.host');
  const port = isEmpty(config?.port)
    ? DEFAULT_DATABASE_PORTS[type as DatabaseMonitorType]
    : parsePort(config?.port, 'config.port');
  const result: Record<string, unknown> = { host, port };

  if (!isEmpty(config?.username) && config?.username !== '') {
    result.username = parseString(config?.username, 'config.username');
  }

  if (config && 'password' in config) {
    const password = config.password;
    if (!isEmpty(password) && !isString(password)) {
      throw new Error('config.password must be a string');
    }
    result.password = password === undefined || password === '' ? null : password;
  }

  if (type === MonitorType.POSTGRES) {
    result.database = parseString(config?.database, 'config.database');
  } else if (
    (type === MonitorType.MYSQL || type === MonitorType.MONGODB) &&
    !isEmpty(config?.database) &&
    config?.database !== ''
  ) {
    result.database = parseString(config?.database, 'config.database');
  }

  if (type === MonitorType.MONGODB && !isEmpty(config?.authSource) && config?.authSource !== '') {
    result.authSource = parseString(config?.authSource, 'config.authSource');
  }

  if (type === MonitorType.REDIS && !isEmpty(config?.db)) {
    result.db = parseIntInRange(config?.db, 'config.db', 0, MAX_REDIS_DB_INDEX);
  }

  result.tls = parseOptionalBoolean(config?.tls, 'config.tls');
  result.tlsSkipVerify = result.tls
    ? parseOptionalBoolean(config?.tlsSkipVerify, 'config.tlsSkipVerify')
    : false;

  return result;
}

function parseOptionalBoolean(value: unknown, field: string): boolean {
  if (isEmpty(value)) return false;
  if (!isBoolean(value)) {
    throw new Error(`${field} must be a boolean`);
  }
  return value;
}

function parseString(value: unknown, field: string): string {
  if (!isString(value) || value.trim().length === 0) {
    throw new Error(`${field} is required and must be a non-empty string`);
  }
  return value.trim();
}

function parsePort(value: unknown, field: string): number {
  const port = isNumber(value) ? value : Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${field} must be an integer between 1 and 65535`);
  }
  return port;
}

function parseIntInRange(value: unknown, field: string, min: number, max: number): number {
  const num = isNumber(value) ? value : Number(value);
  if (!Number.isInteger(num) || num < min || num > max) {
    throw new Error(`${field} must be an integer between ${min} and ${max}`);
  }
  return num;
}

function parsePositiveInt(value: unknown, field: string): number {
  const num = isNumber(value) ? value : Number(value);
  if (!Number.isInteger(num) || num < 1) {
    throw new Error(`${field} must be a positive integer`);
  }
  return num;
}

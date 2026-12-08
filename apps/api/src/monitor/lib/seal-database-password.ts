import { MonitorType } from '@statter/database';
import {
  isDatabaseMonitorType,
  isEmpty,
  isSealedSecret,
  isUndefined,
  sealSecret,
} from '@statter/utils';

interface StoredMonitor {
  type: MonitorType;
  config?: Record<string, unknown> | null;
}

const isSameTarget = (
  type: MonitorType,
  config: Record<string, unknown>,
  existing: StoredMonitor
): boolean =>
  type === existing.type &&
  config.host === existing.config?.host &&
  config.port === existing.config?.port;

export function sealDatabasePassword(
  type: MonitorType,
  config: Record<string, unknown> | null,
  existing: StoredMonitor | null,
  key: string | undefined
): Record<string, unknown> | null {
  if (!config || !isDatabaseMonitorType(type)) return config;

  const { password, ...rest } = config;
  const existingPassword = existing?.config?.password;
  const canKeepExisting =
    existing !== null && isSealedSecret(existingPassword) && isSameTarget(type, rest, existing);

  if (isUndefined(password) || (isSealedSecret(password) && password === existingPassword)) {
    return canKeepExisting ? { ...rest, password: existingPassword } : rest;
  }

  if (isEmpty(password) || password === '') return rest;

  return { ...rest, password: sealSecret(String(password), key) };
}

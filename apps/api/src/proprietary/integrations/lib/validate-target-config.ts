// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { IncidentSeverity, IntegrationTargetConfig } from '@statter/database';
import { isObject } from '@statter/utils';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  isObject(value) && !Array.isArray(value);

const MAX_LABELS = 20;
const MAX_LABEL_LENGTH = 100;
const MAX_VALUE_LENGTH = 255;

const optionalString = (value: unknown, field: string): string | null => {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || value.length > MAX_VALUE_LENGTH) {
    throw new Error(`${field} must be a string of at most ${MAX_VALUE_LENGTH} characters`);
  }
  return value;
};

const optionalBoolean = (value: unknown, field: string, fallback: boolean): boolean => {
  if (value === undefined) return fallback;
  if (typeof value !== 'boolean') throw new Error(`${field} must be a boolean`);
  return value;
};

export const validateIntegrationTargetConfig = (input: unknown): IntegrationTargetConfig => {
  if (input !== undefined && !isRecord(input)) {
    throw new Error('config must be an object');
  }
  const raw = (input ?? {}) as Record<string, unknown>;

  const severityMapping: Partial<Record<IncidentSeverity, string>> = {};
  if (raw['severityMapping'] !== undefined && raw['severityMapping'] !== null) {
    if (!isRecord(raw['severityMapping'])) {
      throw new Error('config.severityMapping must be an object');
    }
    for (const [severity, value] of Object.entries(raw['severityMapping'])) {
      if (!Object.values(IncidentSeverity).includes(severity as IncidentSeverity)) {
        throw new Error(`config.severityMapping has an unknown severity "${severity}"`);
      }
      const mapped = optionalString(value, `config.severityMapping.${severity}`);
      if (mapped) severityMapping[severity as IncidentSeverity] = mapped;
    }
  }

  let labels: string[] = [];
  if (raw['labels'] !== undefined && raw['labels'] !== null) {
    const list = raw['labels'];
    if (!Array.isArray(list) || list.length > MAX_LABELS) {
      throw new Error(`config.labels must be a list of at most ${MAX_LABELS} labels`);
    }
    if (
      !list.every(
        (label) => typeof label === 'string' && label.trim() && label.length <= MAX_LABEL_LENGTH
      )
    ) {
      throw new Error(
        `config.labels must be non-empty strings of at most ${MAX_LABEL_LENGTH} characters`
      );
    }
    labels = [...new Set((list as string[]).map((label) => label.trim()))];
  }

  const onResolve = raw['onResolve'] ?? 'comment';
  if (onResolve !== 'comment' && onResolve !== 'close') {
    throw new Error('config.onResolve must be "comment" or "close"');
  }

  return {
    severityMapping,
    labels,
    syncComments: optionalBoolean(raw['syncComments'], 'config.syncComments', false),
    onResolve,
    reuseOpenIssueForMonitor: optionalBoolean(
      raw['reuseOpenIssueForMonitor'],
      'config.reuseOpenIssueForMonitor',
      true
    ),
    includeErrorDetails: optionalBoolean(
      raw['includeErrorDetails'],
      'config.includeErrorDetails',
      false
    ),
  };
};

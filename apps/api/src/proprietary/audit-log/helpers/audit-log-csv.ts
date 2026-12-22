// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { AuditLogOrm } from '@statter/database';
import { escapeCsvCell } from '@statter/utils';

const UTF8_BOM = '\uFEFF';

const COLUMNS = [
  'created_at',
  'user_type',
  'user_id',
  'user_email',
  'action',
  'target_type',
  'target_id',
  'target_label',
  'ip',
  'user_agent',
  'metadata',
] as const;

const cell = (value: string | null): string => (value === null ? '' : escapeCsvCell(value));

export const buildAuditLogCsv = (rows: AuditLogOrm[]): string => {
  const lines = [
    COLUMNS.join(','),
    ...rows.map((row) =>
      [
        cell(row.createdAt.toISOString()),
        cell(row.userType),
        cell(row.userId),
        cell(row.userEmail),
        cell(row.action),
        cell(row.targetType),
        cell(row.targetId),
        cell(row.targetLabel),
        cell(row.ip),
        cell(row.userAgent),
        cell(row.metadata ? JSON.stringify(row.metadata) : null),
      ].join(',')
    ),
  ];

  return `${UTF8_BOM}${lines.join('\r\n')}\r\n`;
};

export const buildAuditLogFileName = (extension: 'csv' | 'json'): string => {
  const day = new Date().toISOString().slice(0, 10);
  return `statter-audit-log-${day}.${extension}`;
};

import { format } from 'date-fns';
import { IN_UTC } from '../../core/lib/utc';

export interface SlaReportRow {
  monitorName: string;
  monitorUrl: string | null;
  sloTargetPct: number;
  uptimePct: number;
  sloMet: boolean;
  observedSeconds: number;
  downtimeSeconds: number;
  incidents: number;
  longestIncidentSeconds: number;
  mttrSeconds: number | null;
}

export interface SlaReportMeta {
  from: Date;
  to: Date;
}

/** Byte-order mark: without it Excel reads a UTF-8 CSV as Latin-1. */
const UTF8_BOM = '\uFEFF';

const COLUMNS = [
  'monitor',
  'url',
  'period_from',
  'period_to',
  'slo_target_pct',
  'uptime_pct',
  'slo_met',
  'observed_seconds',
  'downtime_seconds',
  'incidents',
  'longest_incident_seconds',
  'mttr_seconds',
] as const;

/** RFC 4180 quoting: only where needed, with embedded quotes doubled. */
const escapeCell = (value: string): string =>
  /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;

const cell = (value: string | number | boolean | null): string => {
  if (value === null) return '';
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  if (typeof value === 'number') return String(value);

  return escapeCell(value);
};

export const buildSlaReportCsv = (meta: SlaReportMeta, rows: SlaReportRow[]): string => {
  const from = meta.from.toISOString();
  const to = meta.to.toISOString();

  const lines = [
    COLUMNS.join(','),
    ...rows.map((row) =>
      [
        cell(row.monitorName),
        cell(row.monitorUrl),
        cell(from),
        cell(to),
        cell(row.sloTargetPct),
        cell(row.uptimePct),
        cell(row.sloMet),
        cell(row.observedSeconds),
        cell(row.downtimeSeconds),
        cell(row.incidents),
        cell(row.longestIncidentSeconds),
        cell(row.mttrSeconds),
      ].join(',')
    ),
  ];

  return `${UTF8_BOM}${lines.join('\r\n')}\r\n`;
};

/** `statter-sla-2026-01-01-2026-01-31.csv` — sortable, and safe on every OS. */
export const buildSlaReportFileName = (meta: SlaReportMeta): string => {
  const day = (value: Date): string => format(value, 'yyyy-MM-dd', IN_UTC);

  return `statter-sla-${day(meta.from)}-${day(meta.to)}.csv`;
};

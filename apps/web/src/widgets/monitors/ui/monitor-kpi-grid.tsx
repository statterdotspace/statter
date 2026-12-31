'use client';

import { useDateFormatter } from '@/shared/lib/date';
import { MetricCell, MetricStrip } from '@/shared/ui/metric-strip';

interface MonitorKpiGridProps {
  isLoading: boolean;
  hasData: boolean;
  uptime30dPct: number | null;
  downtime30dSeconds: number | null;
  minMs: number | null;
  avgMs: number | null;
  maxMs: number | null;
  sslExpiresAt: string | null;
  sloTargetPct: number;
}

const SECONDS_30D = 30 * 24 * 60 * 60;

const toSeconds = (ms: number | null): string => (ms == null ? '—' : (ms / 1000).toFixed(2));

const formatDuration = (seconds: number): string => {
  if (seconds <= 0) return '0s';
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  const s = Math.floor(seconds % 60);
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
};

const sslMonthsLeft = (iso: string | null): number | null => {
  if (!iso) return null;
  const ms = new Date(iso).getTime() - Date.now();
  if (Number.isNaN(ms)) return null;
  return Math.max(0, Math.round((ms / (1000 * 60 * 60 * 24 * 30.44)) * 10) / 10);
};

const MonitorKpiGrid = ({
  isLoading,
  hasData,
  uptime30dPct,
  downtime30dSeconds,
  minMs,
  avgMs,
  maxMs,
  sslExpiresAt,
  sloTargetPct,
}: MonitorKpiGridProps) => {
  const formatter = useDateFormatter();
  const months = sslMonthsLeft(sslExpiresAt);

  // Error budget over 30 days: allowed downtime vs consumed.
  const allowedDowntime = (1 - sloTargetPct / 100) * SECONDS_30D;
  const consumed = downtime30dSeconds ?? 0;
  const budgetLeftPct =
    allowedDowntime > 0
      ? Math.max(0, Math.round(((allowedDowntime - consumed) / allowedDowntime) * 1000) / 10)
      : consumed > 0
        ? 0
        : 100;

  const uptimeValue = !hasData || uptime30dPct == null ? '—' : `${uptime30dPct}%`;

  return (
    <MetricStrip className="sm:grid-cols-3">
      <MetricCell
        label="Uptime · 30 days"
        isLoading={isLoading}
        value={uptimeValue}
        accent={uptime30dPct != null && uptime30dPct >= 99.9 ? 'emerald' : 'default'}
        sub={
          hasData && downtime30dSeconds != null
            ? `${formatDuration(downtime30dSeconds)} downtime`
            : 'No checks yet'
        }
      />

      <MetricCell
        label="SLO · 30 days"
        isLoading={isLoading}
        value={!hasData ? '—' : `${budgetLeftPct}%`}
        accent={
          hasData
            ? budgetLeftPct <= 0
              ? 'rose'
              : budgetLeftPct < 25
                ? 'amber'
                : 'emerald'
            : 'default'
        }
        sub={`Target ${sloTargetPct}% · budget left`}
      />

      <MetricCell
        label="SSL certificate"
        isLoading={isLoading}
        value={months != null ? String(months) : '—'}
        unit={months != null ? 'months left' : undefined}
        sub={sslExpiresAt ? `Exp. ${formatter.numericDate(sslExpiresAt)}` : 'Not tracked'}
        accent={months != null && months < 1 ? 'rose' : 'default'}
      />

      <MetricCell
        label="Minimum response · 30 days"
        isLoading={isLoading}
        value={toSeconds(minMs)}
        unit={minMs != null ? 's' : undefined}
        sub={minMs != null ? `${Math.round(minMs)} ms` : undefined}
      />

      <MetricCell
        label="Average response · 30 days"
        isLoading={isLoading}
        value={toSeconds(avgMs)}
        unit={avgMs != null ? 's' : undefined}
        sub={avgMs != null ? `${Math.round(avgMs)} ms` : undefined}
      />

      <MetricCell
        label="Maximum response · 30 days"
        isLoading={isLoading}
        value={toSeconds(maxMs)}
        unit={maxMs != null ? 's' : undefined}
        sub={maxMs != null ? `${Math.round(maxMs)} ms` : undefined}
        accent={maxMs != null && maxMs > 1000 ? 'amber' : 'default'}
      />
    </MetricStrip>
  );
};

export { MonitorKpiGrid };

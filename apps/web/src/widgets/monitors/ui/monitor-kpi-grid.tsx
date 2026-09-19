import type { MonitorCurrentStatus } from '@/entities';
import { Card, CardDescription, CardHeader, CardTitle } from '@statter/ui/components/card';
import { Skeleton } from '@statter/ui/components/skeleton';

interface MonitorKpiGridProps {
  isLoading: boolean;
  hasData: boolean;
  current: MonitorCurrentStatus | null;
  uptime30dPct: number | null;
  downtime30dSeconds: number | null;
  avgMs: number | null;
  p95Ms: number | null;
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

const durationSince = (iso: string): string => {
  const secs = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  return formatDuration(secs);
};

const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });

const sslMonthsLeft = (iso: string | null): number | null => {
  if (!iso) return null;
  const ms = new Date(iso).getTime() - Date.now();
  if (Number.isNaN(ms)) return null;
  return Math.max(0, Math.round((ms / (1000 * 60 * 60 * 24 * 30.44)) * 10) / 10);
};

interface StatCardProps {
  label: string;
  isLoading: boolean;
  value: React.ReactNode;
  unit?: string;
  sub?: string;
  accent?: 'default' | 'emerald' | 'rose' | 'amber';
}

const accentText: Record<NonNullable<StatCardProps['accent']>, string> = {
  default: '',
  emerald: 'text-emerald-600',
  rose: 'text-rose-600',
  amber: 'text-amber-600',
};

const StatCard = ({ label, isLoading, value, unit, sub, accent = 'default' }: StatCardProps) => (
  <Card>
    <CardHeader className="gap-2">
      <CardDescription className="uppercase tracking-wide text-xs">{label}</CardDescription>
      {isLoading ? (
        <Skeleton className="h-9 w-28" />
      ) : (
        <div className="flex items-baseline gap-1.5">
          <CardTitle className={`text-3xl font-semibold tabular-nums ${accentText[accent]}`}>
            {value}
          </CardTitle>
          {unit ? <span className="text-sm text-neutral-500">{unit}</span> : null}
        </div>
      )}
      <p className="min-h-4 text-xs text-neutral-400">{isLoading ? '' : (sub ?? '')}</p>
    </CardHeader>
  </Card>
);

const MonitorKpiGrid = ({
  isLoading,
  hasData,
  current,
  uptime30dPct,
  downtime30dSeconds,
  avgMs,
  p95Ms,
  sslExpiresAt,
  sloTargetPct,
}: MonitorKpiGridProps) => {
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
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      <StatCard
        label="Current status"
        isLoading={isLoading}
        value={current ? (current.status === 'up' ? 'Up' : 'Down') : '—'}
        accent={current ? (current.status === 'up' ? 'emerald' : 'rose') : 'default'}
        sub={
          current
            ? `${current.status === 'up' ? 'Up' : 'Down'} for ${durationSince(current.since)}`
            : undefined
        }
      />

      <StatCard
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

      <StatCard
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

      <StatCard
        label="Avg response · 30 days"
        isLoading={isLoading}
        value={toSeconds(avgMs)}
        unit={avgMs != null ? 's' : undefined}
        sub={avgMs != null ? `${Math.round(avgMs)} ms` : undefined}
      />

      <StatCard
        label="Slowest 5% (p95) · 30 days"
        isLoading={isLoading}
        value={toSeconds(p95Ms)}
        unit={p95Ms != null ? 's' : undefined}
        sub={p95Ms != null ? `${Math.round(p95Ms)} ms` : undefined}
        accent={p95Ms != null && p95Ms > 1000 ? 'amber' : 'default'}
      />

      <StatCard
        label="SSL certificate"
        isLoading={isLoading}
        value={months != null ? String(months) : '—'}
        unit={months != null ? 'months left' : undefined}
        sub={sslExpiresAt ? `Exp. ${formatDate(sslExpiresAt)}` : 'Not tracked'}
        accent={months != null && months < 1 ? 'rose' : 'default'}
      />
    </div>
  );
};

export { MonitorKpiGrid };

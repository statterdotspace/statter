'use client';

import { formatCount, formatUptime } from '@/entities/analytics';
import type { SloSummaryResponse } from '@/entities/analytics';
import { MetricCell, MetricStrip, type MetricAccent } from '@/shared/ui/metric-strip';
import type { AnalyticsSummary } from '../model/use-analytics-insights';

interface AnalyticsSummaryCardsProps {
  summary: AnalyticsSummary;
  slo?: SloSummaryResponse;
  isLoading?: boolean;
}

const formatMs = (ms: number | null): string => {
  if (ms == null) return '—';
  return ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${Math.round(ms)} ms`;
};

/** The period at a glance — one thin strip of four metrics. */
export const AnalyticsSummaryCards = ({ summary, slo, isLoading }: AnalyticsSummaryCardsProps) => {
  const uptimeAccent: MetricAccent =
    summary.uptimePct == null ? 'default' : summary.uptimePct >= 99 ? 'emerald' : 'rose';

  return (
    <MetricStrip className="lg:grid-cols-4">
      <MetricCell
        label="Checks"
        isLoading={isLoading}
        value={formatCount(summary.totalChecks)}
        sub={
          summary.totalChecks > 0
            ? `${formatCount(summary.regionsCovered)} regions · ${formatCount(summary.bucketsCovered)} buckets`
            : 'No checks in this period'
        }
      />
      <MetricCell
        label="Uptime"
        isLoading={isLoading}
        value={summary.uptimePct != null ? formatUptime(summary.uptimePct) : '—'}
        accent={uptimeAccent}
        sub={slo ? `${slo.breachingCount} breaching` : 'Share of successful checks'}
      />
      <MetricCell
        label="Avg response"
        isLoading={isLoading}
        value={formatMs(summary.avgLatencyMs)}
        sub={`Peak p95 ${formatMs(summary.peakLatencyMs)}`}
      />
      <MetricCell
        label="Failed checks"
        isLoading={isLoading}
        value={formatCount(summary.downChecks)}
        accent={summary.downChecks > 0 ? 'rose' : 'emerald'}
        sub={
          summary.errorRatePct != null
            ? `${summary.errorRatePct}% of all checks failed`
            : 'No checks in this period'
        }
      />
    </MetricStrip>
  );
};

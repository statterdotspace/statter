'use client';

import type { ReactNode } from 'react';
import { Activity, Gauge, Timer, TriangleAlert } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@statter/ui/components/card';
import { Skeleton } from '@statter/ui/components/skeleton';
import { formatCount, formatUptime } from '@/entities/analytics';
import type { SloSummaryResponse } from '@/entities/analytics';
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

const SummaryCard = ({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  hint: ReactNode;
  icon: LucideIcon;
  tone?: 'neutral' | 'good' | 'bad';
}) => {
  const toneClass =
    tone === 'good' ? 'text-emerald-600' : tone === 'bad' ? 'text-red-600' : 'text-foreground';

  return (
    <Card size="sm">
      <CardHeader>
        <CardDescription className="text-xs uppercase tracking-wide">{label}</CardDescription>
        <CardTitle className={`font-mono text-2xl tabular-nums ${toneClass}`}>{value}</CardTitle>
        <CardAction>
          <Icon className="size-4 text-muted-foreground" />
        </CardAction>
      </CardHeader>
      <CardContent className="pt-0 text-xs text-muted-foreground">{hint}</CardContent>
    </Card>
  );
};

export const AnalyticsSummaryCards = ({ summary, slo, isLoading }: AnalyticsSummaryCardsProps) => {
  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-[104px] w-full rounded-xl" />
        ))}
      </div>
    );
  }

  const uptimeTone: 'good' | 'bad' | 'neutral' =
    summary.uptimePct == null ? 'neutral' : summary.uptimePct >= 99 ? 'good' : 'bad';

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <SummaryCard
        label="Checks"
        value={formatCount(summary.totalChecks)}
        icon={Activity}
        hint={
          summary.totalChecks > 0
            ? `${formatCount(summary.regionsCovered)} regions · ${formatCount(summary.bucketsCovered)} buckets`
            : 'No checks in this period'
        }
      />
      <SummaryCard
        label="Uptime"
        value={summary.uptimePct != null ? formatUptime(summary.uptimePct) : '—'}
        icon={Gauge}
        tone={uptimeTone}
        hint={slo ? `${slo.breachingCount} breaching` : 'Share of successful checks'}
      />
      <SummaryCard
        label="Avg response"
        value={formatMs(summary.avgLatencyMs)}
        icon={Timer}
        hint={`Peak p95 ${formatMs(summary.peakLatencyMs)}`}
      />
      <SummaryCard
        label="Failed checks"
        value={formatCount(summary.downChecks)}
        icon={TriangleAlert}
        tone={summary.downChecks > 0 ? 'bad' : 'good'}
        hint={
          summary.errorRatePct != null
            ? `${summary.errorRatePct}% of all checks failed`
            : 'No checks in this period'
        }
      />
    </div>
  );
};

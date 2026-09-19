'use client';

import { CartesianGrid, Line, LineChart, XAxis } from 'recharts';

import { Card, CardContent, CardHeader, CardTitle } from '@statter/ui/components/card';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@statter/ui/components/chart';
import { Skeleton } from '@statter/ui/components/skeleton';
import { formatDuration, formatSignedChange } from '@/entities/analytics';
import type { IncidentKpiResponse } from '@/entities/analytics';

interface IncidentKpiCardProps {
  data?: IncidentKpiResponse;
  isLoading?: boolean;
}

const KpiTile = ({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: 'good' | 'bad' | 'neutral';
}) => {
  const toneClass =
    tone === 'good' ? 'text-emerald-600' : tone === 'bad' ? 'text-red-600' : 'text-foreground';
  return (
    <div className="flex flex-col rounded-lg border p-3">
      <span className="text-xs uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className={`text-2xl font-semibold ${toneClass}`}>{value}</span>
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </div>
  );
};

const trendChartConfig = {
  incidentCount: {
    label: 'Incidents',
    color: 'var(--chart-1)',
  },
} satisfies ChartConfig;

const formatBucketLabel = (bucket: string): string => {
  const date = new Date(bucket);
  if (Number.isNaN(date.getTime())) return bucket;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const TrendSparkline = ({ trend }: { trend: IncidentKpiResponse['trend'] }) => {
  if (trend.length === 0) return null;
  const max = Math.max(1, ...trend.map((p) => p.incidentCount));

  return (
    <div className="rounded-lg border p-3">
      <div className="mb-2 flex items-baseline justify-between">
        <span className="text-xs uppercase tracking-wide text-muted-foreground">
          Incident trend
        </span>
        <span className="text-xs text-muted-foreground">peak {max} / bucket</span>
      </div>
      <ChartContainer config={trendChartConfig} className="aspect-auto h-40 w-full">
        <LineChart accessibilityLayer data={trend} margin={{ left: 12, right: 12 }}>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="bucket"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            tickFormatter={formatBucketLabel}
          />
          <ChartTooltip
            cursor={false}
            content={
              <ChartTooltipContent labelFormatter={(_, payload) => formatBucketLabel(String(payload?.[0]?.payload?.bucket ?? ''))} />
            }
          />
          <Line
            dataKey="incidentCount"
            type="linear"
            stroke="var(--color-incidentCount)"
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </ChartContainer>
    </div>
  );
};

export const IncidentKpiCard = ({ data, isLoading }: IncidentKpiCardProps) => {
  if (isLoading || !data) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Incident KPIs</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </CardContent>
      </Card>
    );
  }

  const changeTone: 'good' | 'bad' | 'neutral' =
    data.incidentCountChangePct == null
      ? 'neutral'
      : data.incidentCountChangePct > 0
        ? 'bad'
        : data.incidentCountChangePct < 0
          ? 'good'
          : 'neutral';

  return (
    <Card>
      <CardHeader>
        <CardTitle>Incident KPIs</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <KpiTile
            label="Incidents"
            value={String(data.totalIncidents)}
            hint={`${data.openIncidents} open · ${data.resolvedIncidents} resolved`}
          />
          <KpiTile
            label="MTTR"
            value={formatDuration(data.mttrSeconds)}
            hint="Mean time to resolve"
          />
          <KpiTile
            label="MTBF"
            value={formatDuration(data.mtbfSeconds)}
            hint="Mean time between failures"
          />
          <KpiTile
            label="vs previous period"
            value={formatSignedChange(data.incidentCountChangePct)}
            hint={
              data.previousPeriodIncidents != null
                ? `${data.previousPeriodIncidents} last period`
                : undefined
            }
            tone={changeTone}
          />
        </div>
        <TrendSparkline trend={data.trend} />
      </CardContent>
    </Card>
  );
};

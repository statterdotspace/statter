'use client';

import { Label, PolarRadiusAxis, RadialBar, RadialBarChart } from 'recharts';
import { ShieldCheck } from 'lucide-react';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@statter/ui/components/chart';
import { Skeleton } from '@statter/ui/components/skeleton';
import { formatCount, formatDuration, type IncidentKpiResponse } from '@/entities/analytics';
import { DetailsSection } from '@/shared/ui/details-layout';
import { MetricCell, MetricStrip } from '@/shared/ui/metric-strip';
import { AnalyticsSectionEmpty } from './analytics-section-empty';

interface IncidentStatusCardProps {
  data?: IncidentKpiResponse;
  isLoading?: boolean;
  className?: string;
}

const chartConfig = {
  resolved: { label: 'Resolved', color: 'var(--primary)' },
  open: { label: 'Open', color: 'var(--destructive)' },
} satisfies ChartConfig;

const TITLE = 'Incident status';
const DESCRIPTION = 'Open vs resolved incidents';

export const IncidentStatusCard = ({ data, isLoading, className }: IncidentStatusCardProps) => {
  if (isLoading || !data) {
    return (
      <DetailsSection title={TITLE} description={DESCRIPTION} className={className}>
        <Skeleton className="h-[180px] w-full rounded-lg" />
        <Skeleton className="h-[66px] w-full rounded-lg" />
      </DetailsSection>
    );
  }

  const chartData = [{ resolved: data.resolvedIncidents, open: data.openIncidents }];
  const resolutionRate =
    data.totalIncidents > 0
      ? Math.round((data.resolvedIncidents / data.totalIncidents) * 100)
      : null;

  return (
    <DetailsSection title={TITLE} description={DESCRIPTION} className={className}>
      {data.totalIncidents === 0 ? (
        <AnalyticsSectionEmpty
          icon={ShieldCheck}
          title="No incidents"
          description="Every monitor stayed healthy in this period."
          className="min-h-[180px]"
        />
      ) : (
        <ChartContainer config={chartConfig} className="aspect-auto h-[180px] w-full">
          <RadialBarChart
            data={chartData}
            cy="70%"
            startAngle={180}
            endAngle={0}
            innerRadius={70}
            outerRadius={105}
          >
            <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel />} />
            <PolarRadiusAxis tick={false} tickLine={false} axisLine={false}>
              <Label
                content={({ viewBox }) => {
                  if (!viewBox || !('cx' in viewBox) || !('cy' in viewBox)) return null;
                  const cx = Number(viewBox.cx ?? 0);
                  const cy = Number(viewBox.cy ?? 0);
                  return (
                    <text x={cx} y={cy} textAnchor="middle">
                      <tspan
                        x={cx}
                        y={cy - 14}
                        className="fill-foreground text-xl font-semibold tabular-nums"
                      >
                        {formatCount(data.totalIncidents)}
                      </tspan>
                      <tspan x={cx} y={cy + 4} className="fill-muted-foreground text-xs">
                        incidents
                      </tspan>
                    </text>
                  );
                }}
              />
            </PolarRadiusAxis>
            <RadialBar
              dataKey="resolved"
              stackId="incidents"
              cornerRadius={3}
              fill="var(--color-resolved)"
              className="stroke-transparent stroke-2"
            />
            <RadialBar
              dataKey="open"
              stackId="incidents"
              cornerRadius={3}
              fill="var(--color-open)"
              className="stroke-transparent stroke-2"
            />
          </RadialBarChart>
        </ChartContainer>
      )}
      <MetricStrip className="grid-cols-3">
        <MetricCell label="Resolved" value={resolutionRate != null ? `${resolutionRate}%` : '—'} />
        <MetricCell label="MTTR" value={formatDuration(data.mttrSeconds)} />
        <MetricCell label="MTBF" value={formatDuration(data.mtbfSeconds)} />
      </MetricStrip>
    </DetailsSection>
  );
};

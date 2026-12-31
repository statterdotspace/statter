'use client';

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { ShieldCheck } from 'lucide-react';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@statter/ui/components/chart';
import { Skeleton } from '@statter/ui/components/skeleton';
import { formatCount, formatSignedChange, type IncidentKpiResponse } from '@/entities/analytics';
import { useDateFormatter } from '@/shared/lib/date';
import { cn } from '@/shared/lib/utils';
import { DetailsSection } from '@/shared/ui/details-layout';
import { AnalyticsSectionEmpty } from './analytics-section-empty';

interface IncidentTrendCardProps {
  data?: IncidentKpiResponse;
  isLoading?: boolean;
  isHourly: boolean;
  className?: string;
}

const chartConfig = {
  incidentCount: { label: 'Incidents', color: 'var(--primary)' },
} satisfies ChartConfig;

const TITLE = 'Incidents over time';

export const IncidentTrendCard = ({
  data,
  isLoading,
  isHourly,
  className,
}: IncidentTrendCardProps) => {
  const formatter = useDateFormatter();

  if (isLoading || !data) {
    return (
      <DetailsSection
        title={TITLE}
        description="How many incidents started in each bucket"
        className={className}
      >
        <Skeleton className="h-[220px] w-full rounded-lg" />
      </DetailsSection>
    );
  }

  const change = data.incidentCountChangePct;
  const trend =
    change == null || change === 0
      ? { text: 'text-muted-foreground', dot: 'bg-muted-foreground/40' }
      : change > 0
        ? { text: 'text-rose-600 dark:text-rose-400', dot: 'bg-destructive' }
        : { text: 'text-emerald-600 dark:text-emerald-400', dot: 'bg-emerald-500' };

  const peak = Math.max(0, ...data.trend.map((point) => point.incidentCount));
  const tickLabel = (value: string): string =>
    isHourly ? formatter.time(value, value) : formatter.monthDay(value, value);

  return (
    <DetailsSection
      title={TITLE}
      className={className}
      description={`${formatCount(data.totalIncidents)} incidents · ${formatCount(data.openIncidents)} still open · peak ${peak} per bucket`}
      action={
        <span
          className={cn(
            'inline-flex h-6 items-center gap-1.5 rounded-md border border-border px-2 text-xs font-medium tabular-nums',
            trend.text
          )}
          title="Change vs the previous period"
        >
          <span aria-hidden className={cn('size-1.5 rounded-full', trend.dot)} />
          {formatSignedChange(change)}
        </span>
      }
    >
      {data.trend.length === 0 ? (
        <AnalyticsSectionEmpty
          icon={ShieldCheck}
          title="No incidents in this period"
          className="h-[220px]"
        />
      ) : (
        <ChartContainer config={chartConfig} className="aspect-auto h-[220px] w-full">
          <BarChart accessibilityLayer data={data.trend}>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="bucket"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              minTickGap={24}
              tickFormatter={tickLabel}
            />
            <YAxis tickLine={false} axisLine={false} width={32} allowDecimals={false} />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  labelFormatter={(value) =>
                    isHourly
                      ? formatter.monthDayTime(String(value), String(value))
                      : formatter.monthDay(String(value), String(value))
                  }
                />
              }
            />
            <Bar dataKey="incidentCount" fill="var(--color-incidentCount)" radius={[2, 2, 0, 0]} />
          </BarChart>
        </ChartContainer>
      )}
      <p className="text-xs text-muted-foreground">
        {data.previousPeriodIncidents != null
          ? `${formatCount(data.previousPeriodIncidents)} incidents in the previous period of the same length`
          : 'No comparable previous period'}
      </p>
    </DetailsSection>
  );
};

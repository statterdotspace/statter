'use client';

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@statter/ui/components/card';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@statter/ui/components/chart';
import { Badge } from '@statter/ui/components/badge';
import { Skeleton } from '@statter/ui/components/skeleton';
import { formatCount, formatSignedChange, type IncidentKpiResponse } from '@/entities/analytics';
import { useDateFormatter } from '@/shared/lib/date';
import { cn } from '@statter/ui/lib';

interface IncidentTrendCardProps {
  data?: IncidentKpiResponse;
  isLoading?: boolean;
  isHourly: boolean;
}

const chartConfig = {
  incidentCount: { label: 'Incidents', color: 'var(--primary)' },
} satisfies ChartConfig;

export const IncidentTrendCard = ({ data, isLoading, isHourly }: IncidentTrendCardProps) => {
  const formatter = useDateFormatter();

  if (isLoading || !data) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Incidents over time</CardTitle>
          <CardDescription>How many incidents started in each bucket</CardDescription>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[220px] w-full" />
        </CardContent>
      </Card>
    );
  }

  const change = data.incidentCountChangePct;
  const TrendIcon = change == null || change === 0 ? Minus : change > 0 ? TrendingUp : TrendingDown;
  const trendClass =
    change == null || change === 0
      ? 'text-muted-foreground'
      : change > 0
        ? 'text-red-600'
        : 'text-emerald-600';

  const peak = Math.max(0, ...data.trend.map((point) => point.incidentCount));
  const tickLabel = (value: string): string =>
    isHourly ? formatter.time(value, value) : formatter.monthDay(value, value);

  return (
    <Card>
      <CardHeader className="border-b pb-4">
        <CardTitle>Incidents over time</CardTitle>
        <CardDescription>
          {formatCount(data.totalIncidents)} incidents · {formatCount(data.openIncidents)} still
          open · peak {peak} per bucket
        </CardDescription>
        <CardAction>
          <Badge variant="outline" className={cn(trendClass, 'h-7 px-2 font-medium')}>
            {formatSignedChange(change)}
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="px-2 pt-2 sm:px-4">
        {data.trend.length === 0 ? (
          <div className="flex h-[220px] items-center justify-center text-sm text-muted-foreground">
            No incidents in this period
          </div>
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
              <Bar
                dataKey="incidentCount"
                fill="var(--color-incidentCount)"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>
      <CardFooter className="text-sm text-muted-foreground">
        {data.previousPeriodIncidents != null
          ? `${formatCount(data.previousPeriodIncidents)} incidents in the previous period of the same length`
          : 'No comparable previous period'}
      </CardFooter>
    </Card>
  );
};

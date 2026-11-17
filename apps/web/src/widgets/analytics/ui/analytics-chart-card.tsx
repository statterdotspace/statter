'use client';

import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import {
  latencyPercentileOptions,
  type AnalyticsChartMetric,
  type AnalyticsTimeseriesResponse,
  type LatencyPercentile,
} from '@/entities/analytics';
import { useDateFormatter } from '@/shared/lib/date';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@statter/ui/components/card';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from '@statter/ui/components/chart';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@statter/ui/components/select';
import { Skeleton } from '@statter/ui/components/skeleton';
import { useAnalyticsChart } from '../model/use-analytics-chart';
import { SelectGroup } from '@statter/ui/components';

interface AnalyticsChartCardProps {
  timeseries?: AnalyticsTimeseriesResponse;
  isLoading?: boolean;
  isHourly: boolean;
  metric: AnalyticsChartMetric;
  percentile?: LatencyPercentile;
  onPercentileChange?: (percentile: LatencyPercentile) => void;
  className?: string;
  height?: number;
}

const metricMeta: Record<AnalyticsChartMetric, { title: string; description: string }> = {
  latency: { title: 'Response time by region', description: 'Latency across your monitors' },
  uptime: { title: 'Uptime over time', description: 'Share of successful checks per bucket' },
  volume: { title: 'Check volume', description: 'Successful vs failed checks per bucket' },
};

const formatValue = (value: number, unit: 'ms' | '%' | ''): string => {
  if (unit === 'ms') return `${value} ms`;
  if (unit === '%') return `${value}%`;
  return new Intl.NumberFormat('en-US').format(value);
};

export const AnalyticsChartCard = ({
  timeseries,
  isLoading,
  isHourly,
  metric,
  percentile = 'p95',
  onPercentileChange,
  className,
  height = 280,
}: AnalyticsChartCardProps) => {
  const formatter = useDateFormatter();
  const { data, series, config, unit } = useAnalyticsChart(timeseries, metric, percentile);
  const meta = metricMeta[metric];
  const hasData = data.length > 0;
  const isStackedBars = metric === 'volume';

  const axes = [
    <CartesianGrid key="grid" vertical={false} />,
    <XAxis
      key="x"
      dataKey="date"
      tickLine={false}
      axisLine={false}
      tickMargin={8}
      minTickGap={24}
      tickFormatter={(value) =>
        isHourly ? formatter.time(String(value)) : formatter.monthDay(String(value))
      }
    />,
    <YAxis
      key="y"
      tickLine={false}
      axisLine={false}
      width={46}
      domain={metric === 'uptime' ? ['dataMin - 1', 100] : undefined}
      tickFormatter={(value) => (unit ? `${value}${unit}` : String(value))}
    />,
    <ChartTooltip
      key="tooltip"
      cursor={isStackedBars}
      content={
        <ChartTooltipContent
          indicator="dot"
          formatter={(value, name, item) => {
            const label = config[name as keyof typeof config]?.label ?? name;
            const color = (item as { color?: string }).color ?? `var(--color-${String(name)})`;
            return (
              <>
                <div
                  className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                  style={{ backgroundColor: color }}
                />
                <div className="flex flex-1 items-center justify-between gap-2 leading-none">
                  <span className="text-muted-foreground">{label}</span>
                  <span className="font-mono font-medium tabular-nums text-foreground">
                    {typeof value === 'number' ? formatValue(value, unit) : String(value)}
                  </span>
                </div>
              </>
            );
          }}
          labelFormatter={(value) =>
            isHourly ? formatter.monthDayTime(String(value)) : formatter.monthDay(String(value))
          }
        />
      }
    />,
    <ChartLegend key="legend" content={<ChartLegendContent className="justify-start" />} />,
  ];

  return (
    <Card className={className}>
      <CardHeader className="border-b pb-4">
        <CardTitle>{meta.title}</CardTitle>
        <CardDescription>{meta.description}</CardDescription>
        {metric === 'latency' && onPercentileChange ? (
          <CardAction>
            <Select
              items={Object.fromEntries(
                latencyPercentileOptions.map((option) => [option.value, option.label])
              )}
              value={percentile}
              onValueChange={(value) => value && onPercentileChange(value as LatencyPercentile)}
            >
              <SelectTrigger size="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {latencyPercentileOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value} title={option.hint}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent className="px-2 pt-2 sm:px-4">
        {isLoading ? (
          <Skeleton className="w-full" style={{ height }} />
        ) : hasData ? (
          <ChartContainer config={config} className="aspect-auto w-full" style={{ height }}>
            {isStackedBars ? (
              <BarChart data={data}>
                {axes}
                {series.map((s) => (
                  <Bar
                    key={s.key}
                    dataKey={s.key}
                    stackId="checks"
                    fill={`var(--color-${s.key})`}
                    radius={s.key === series[series.length - 1]?.key ? [4, 4, 0, 0] : 0}
                  />
                ))}
              </BarChart>
            ) : (
              <AreaChart data={data}>
                <defs>
                  {series.map((s) => (
                    <linearGradient
                      key={s.key}
                      id={`fill-${metric}-${s.key}`}
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="5%" stopColor={`var(--color-${s.key})`} stopOpacity={0.32} />
                      <stop offset="95%" stopColor={`var(--color-${s.key})`} stopOpacity={0.04} />
                    </linearGradient>
                  ))}
                </defs>
                {axes}
                {series.map((s) => (
                  <Area
                    key={s.key}
                    dataKey={s.key}
                    type="natural"
                    fill={`url(#fill-${metric}-${s.key})`}
                    stroke={`var(--color-${s.key})`}
                    strokeWidth={2}
                    connectNulls
                  />
                ))}
              </AreaChart>
            )}
          </ChartContainer>
        ) : (
          <div
            className="flex items-center justify-center text-sm text-muted-foreground"
            style={{ height }}
          >
            No data available
          </div>
        )}
      </CardContent>
    </Card>
  );
};

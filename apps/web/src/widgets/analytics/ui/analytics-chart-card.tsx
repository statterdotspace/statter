'use client';

import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import {
  analyticsChartMetricOptions,
  latencyPercentileOptions,
  type AnalyticsChartMetric,
  type AnalyticsTimeseriesResponse,
  type LatencyPercentile,
} from '@/entities/analytics';
import {
  Card,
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
import { Tabs, TabsList, TabsTrigger } from '@statter/ui/components/tabs';
import { useAnalyticsChart } from '../model/use-analytics-chart';
import { SelectGroup } from '@statter/ui/components';

interface AnalyticsChartCardProps {
  timeseries?: AnalyticsTimeseriesResponse;
  isLoading?: boolean;
  isHourly: boolean;
  metric: AnalyticsChartMetric;
  onMetricChange: (metric: AnalyticsChartMetric) => void;
  percentile: LatencyPercentile;
  onPercentileChange: (percentile: LatencyPercentile) => void;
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
  onMetricChange,
  percentile,
  onPercentileChange,
}: AnalyticsChartCardProps) => {
  const { data, series, config, unit } = useAnalyticsChart(timeseries, metric, percentile);
  const meta = metricMeta[metric];
  const hasData = data.length > 0;

  return (
    <Card>
      <CardHeader className="flex items-center gap-2 space-y-0 border-b py-5 sm:flex-row">
        <div className="grid flex-1 gap-1">
          <CardTitle>{meta.title}</CardTitle>
          <CardDescription>{meta.description}</CardDescription>
        </div>
        {/* Percentile only means something for the latency view. */}
        {metric === 'latency' ? (
          <Select
            items={Object.fromEntries(
              latencyPercentileOptions.map((option) => [option.value, option.label])
            )}
            value={percentile}
            onValueChange={(value) => value && onPercentileChange(value as LatencyPercentile)}
          >
            <SelectTrigger size="sm" className="sm:ml-auto">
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
        ) : null}
        <Tabs
          value={metric}
          onValueChange={(value) => onMetricChange(value as AnalyticsChartMetric)}
          className={metric === 'latency' ? undefined : 'sm:ml-auto'}
        >
          <TabsList>
            {analyticsChartMetricOptions.map((opt) => (
              <TabsTrigger key={opt.value} value={opt.value}>
                {opt.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </CardHeader>
      <CardContent className="px-2 pt-4 sm:px-6 sm:pt-6">
        {isLoading ? (
          <Skeleton className="h-[280px] w-full" />
        ) : hasData ? (
          <ChartContainer config={config} className="aspect-auto h-[280px] w-full">
            <AreaChart data={data}>
              <defs>
                {series.map((s) => (
                  <linearGradient key={s.key} id={`fill-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={`var(--color-${s.key})`} stopOpacity={0.32} />
                    <stop offset="95%" stopColor={`var(--color-${s.key})`} stopOpacity={0.04} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="date"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                tickFormatter={(value) => {
                  const date = new Date(String(value));
                  return isHourly
                    ? date.toLocaleTimeString('en-US', {
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: false,
                      })
                    : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                }}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={46}
                tickFormatter={(value) => (unit ? `${value}${unit}` : String(value))}
              />
              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    indicator="dot"
                    formatter={(value, name, item) => {
                      const label = config[name as keyof typeof config]?.label ?? name;
                      const color =
                        (item as { color?: string }).color ?? `var(--color-${String(name)})`;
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
                    labelFormatter={(value) => {
                      const date = new Date(String(value));
                      return isHourly
                        ? date.toLocaleString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                    }}
                  />
                }
              />
              {series.map((s) => (
                <Area
                  key={s.key}
                  dataKey={s.key}
                  type="natural"
                  fill={`url(#fill-${s.key})`}
                  stroke={`var(--color-${s.key})`}
                  strokeWidth={2}
                  connectNulls
                />
              ))}
              <ChartLegend content={<ChartLegendContent className="justify-start" />} />
            </AreaChart>
          </ChartContainer>
        ) : (
          <div className="flex h-[280px] items-center justify-center text-sm text-muted-foreground">
            No data available
          </div>
        )}
      </CardContent>
    </Card>
  );
};

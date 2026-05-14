import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import type { ChartPoint, ChartRegion } from '@/features/monitor';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/shared/ui/chart';
import { DateRangePicker } from '@/shared/ui/date-range-picker';
import type { DateRangeValue } from '@/shared/lib/date-range';

interface MonitorLatencyChartCardProps {
  chartData: ChartPoint[];
  chartRegions: ChartRegion[];
  range: DateRangeValue;
  timeRangeLabel: string;
  isHourlyRange: boolean;
  onRangeChange: (value: DateRangeValue) => void;
}

const chartConfig = {
  eu: { label: 'EU', color: 'var(--primary)' }, // original blue accent
  ua: { label: 'UA', color: 'var(--chart-2)' }, // original neutral gray
  us: { label: 'US', color: 'oklch(0.62 0.15 162)' }, // emerald — distinct from blue/gray
  asia: { label: 'Asia', color: 'oklch(0.70 0.15 55)' }, // amber
} satisfies ChartConfig;

const MonitorLatencyChartCard = ({
  chartData,
  chartRegions,
  range,
  timeRangeLabel,
  isHourlyRange,
  onRangeChange,
}: MonitorLatencyChartCardProps) => {
  const regions = chartRegions.length > 0 ? chartRegions : (['eu'] as ChartRegion[]);

  return (
    <Card className="border border-neutral-200 pt-0 ring-0">
      <CardHeader className="flex items-center gap-2 space-y-0 border-b py-5 sm:flex-row">
        <div className="grid flex-1 gap-1">
          <CardTitle>Latency by region</CardTitle>
          <CardDescription>Real check history ({timeRangeLabel})</CardDescription>
        </div>
        <DateRangePicker value={range} onChange={onRangeChange} className="sm:ml-auto" />
      </CardHeader>
      <CardContent className="px-2 pt-4 sm:px-6 sm:pt-6">
        <ChartContainer config={chartConfig} className="aspect-auto h-[280px] w-full">
          <AreaChart data={chartData}>
            <defs>
              {regions.map((region) => (
                <linearGradient key={region} id={`fill-${region}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={`var(--color-${region})`} stopOpacity={0.32} />
                  <stop offset="95%" stopColor={`var(--color-${region})`} stopOpacity={0.04} />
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
                return isHourlyRange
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
              tickFormatter={(value) => `${value}ms`}
            />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  indicator="dot"
                  labelFormatter={(value) => {
                    const date = new Date(String(value));
                    return isHourlyRange
                      ? date.toLocaleString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : date.toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                        });
                  }}
                />
              }
            />
            {regions.map((region) => (
              <Area
                key={region}
                dataKey={region}
                type="natural"
                fill={`url(#fill-${region})`}
                stroke={`var(--color-${region})`}
                strokeWidth={2}
                connectNulls
              />
            ))}
            <ChartLegend content={<ChartLegendContent />} />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
};

export { MonitorLatencyChartCard };

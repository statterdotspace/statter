'use client';

import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import type { ChartPoint, ChartRegion } from '@/features/monitor';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@statter/ui/components/chart';
import { DateRangePicker } from '@statter/ui/components/date-range-picker';
import {
  defaultMonitorRegion,
  monitorRegionColor,
  monitorRegionLabel,
  monitorRegionOptions,
} from '@/entities/monitor';
import { useDateFormatter } from '@/shared/lib/date';
import type { DateRangeValue } from '@/shared/lib/date-range';
import { DetailsSection } from '@/shared/ui/details-layout';

interface MonitorLatencyChartCardProps {
  chartData: ChartPoint[];
  chartRegions: ChartRegion[];
  range: DateRangeValue;
  timeRangeLabel: string;
  isHourlyRange: boolean;
  onRangeChange: (value: DateRangeValue) => void;
}

const chartConfig: ChartConfig = Object.fromEntries(
  monitorRegionOptions.map((region) => [
    region,
    { label: monitorRegionLabel(region), color: monitorRegionColor(region) },
  ])
);

const MonitorLatencyChartCard = ({
  chartData,
  chartRegions,
  range,
  timeRangeLabel,
  isHourlyRange,
  onRangeChange,
}: MonitorLatencyChartCardProps) => {
  const formatter = useDateFormatter();
  const regions = chartRegions.length > 0 ? chartRegions : [defaultMonitorRegion];

  return (
    <DetailsSection
      title="Latency by region"
      description={`Real check history (${timeRangeLabel})`}
      action={<DateRangePicker value={range} onChange={onRangeChange} />}
    >
      <ChartContainer config={chartConfig} className="aspect-auto h-[260px] w-full">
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
            tickFormatter={(value) =>
              isHourlyRange ? formatter.time(String(value)) : formatter.monthDay(String(value))
            }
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
                labelFormatter={(value) =>
                  isHourlyRange
                    ? formatter.monthDayTime(String(value))
                    : formatter.monthDay(String(value))
                }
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
    </DetailsSection>
  );
};

export { MonitorLatencyChartCard };

'use client';

import { useState } from 'react';
import { Activity, AlertTriangle, CalendarClock, Gauge, Globe, Timer } from 'lucide-react';
import {
  formatCheckStatusLabel,
  formatCount,
  formatDuration,
  formatRegionLabel,
  type LatencyPercentile,
} from '@/entities/analytics';
import { DateRangePicker } from '@statter/ui/components/date-range-picker';
import { useDateFormatter } from '@/shared/lib/date';
import { useAnalytics } from '../model/use-analytics';
import { useAnalyticsInsights } from '../model/use-analytics-insights';
import { AnalyticsChartCard } from './analytics-chart-card';
import { AnalyticsFiltersBar } from './analytics-filters';
import { AnalyticsSummaryCards } from './analytics-summary-cards';
import { BreakdownCard, type BreakdownTab } from './breakdown-card';
import { IncidentStatusCard } from './incident-status-card';
import { IncidentTrendCard } from './incident-trend-card';
import { SloSummaryCard } from './slo-summary-card';

const formatMs = (ms: number): string =>
  ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${Math.round(ms)} ms`;

export const AnalyticsView = () => {
  const {
    range,
    setRange,
    filters,
    setFilters,
    isHourly,
    slo,
    sloLoading,
    incidents,
    incidentsLoading,
    timeseries,
    timeseriesLoading,
    breakdown,
    breakdownLoading,
  } = useAnalytics();
  const [percentile, setPercentile] = useState<LatencyPercentile>('p95');
  const insights = useAnalyticsInsights(timeseries, breakdown, slo);
  const formatter = useDateFormatter();

  const formatBucketLabel = (iso: string): string =>
    isHourly ? formatter.monthDayTime(iso, iso) : formatter.monthDay(iso, iso);

  const monitorTabs: BreakdownTab[] = [
    {
      value: 'least-reliable',
      label: 'Least reliable',
      metricLabel: 'Downtime',
      items: breakdown?.leastReliable ?? [],
      formatValue: (item) => formatDuration(item.count),
    },
    {
      value: 'slowest',
      label: 'Slowest',
      metricLabel: 'p95',
      items: breakdown?.slowest ?? [],
      formatValue: (item) => formatMs(item.count),
    },
    {
      value: 'most-incidents',
      label: 'Most incidents',
      metricLabel: 'Incidents',
      items: insights.incidentsByMonitor,
    },
  ];

  const regionTabs: BreakdownTab[] = [
    {
      value: 'regions',
      label: 'Regions',
      metricLabel: 'Checks',
      items: breakdown?.byRegion ?? [],
      renderLabel: (item) => formatRegionLabel(item.label),
    },
    {
      value: 'region-errors',
      label: 'Error rate',
      metricLabel: 'Failed %',
      items: insights.errorRateByRegion,
      formatValue: (item) => `${item.count.toFixed(2)}%`,
    },
  ];

  const statusTabs: BreakdownTab[] = [
    {
      value: 'statuses',
      label: 'Statuses',
      metricLabel: 'Checks',
      items: breakdown?.byCheckStatus ?? [],
      renderLabel: (item) => formatCheckStatusLabel(item.label),
    },
    {
      value: 'codes',
      label: 'HTTP codes',
      metricLabel: 'Checks',
      items: breakdown?.byStatusCode ?? [],
    },
    {
      value: 'code-classes',
      label: 'Code classes',
      metricLabel: 'Checks',
      items: insights.statusClasses,
    },
  ];

  const issuesTabs: BreakdownTab[] = [
    {
      value: 'failures',
      label: 'Failure reasons',
      metricLabel: 'Failed checks',
      items: breakdown?.failureReasons ?? [],
    },
    {
      value: 'latency-dist',
      label: 'Response-time distribution',
      metricLabel: 'Checks',
      items: breakdown?.latencyDistribution ?? [],
    },
  ];

  const periodTabs: BreakdownTab[] = [
    {
      value: 'busiest',
      label: 'Busiest periods',
      metricLabel: 'Checks',
      items: insights.busiestPeriods,
      renderLabel: (item) => formatBucketLabel(item.label),
    },
    {
      value: 'worst',
      label: 'Worst periods',
      metricLabel: 'Failed checks',
      items: insights.worstPeriods,
      renderLabel: (item) => formatBucketLabel(item.label),
      formatValue: (item) =>
        item.downCount
          ? `${formatCount(item.count)} of ${formatCount(item.downCount)}`
          : formatCount(item.count),
    },
  ];

  const budgetTabs: BreakdownTab[] = [
    {
      value: 'burn',
      label: 'Budget burn',
      metricLabel: 'Burned',
      items: insights.budgetBurnByMonitor,
      formatValue: (item) => `${item.count.toFixed(0)}%`,
    },
    {
      value: 'downtime',
      label: 'Downtime',
      metricLabel: 'Downtime',
      items: insights.downtimeByMonitor,
      formatValue: (item) => formatDuration(item.count),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <AnalyticsFiltersBar value={filters} onChange={setFilters} />
        <DateRangePicker value={range} onChange={setRange} />
      </div>

      <AnalyticsSummaryCards
        summary={insights.summary}
        slo={slo}
        isLoading={timeseriesLoading || sloLoading}
      />

      {/* One card per metric — latency keeps the full width it needs. */}
      <AnalyticsChartCard
        timeseries={timeseries}
        isLoading={timeseriesLoading}
        isHourly={isHourly}
        metric="latency"
        percentile={percentile}
        onPercentileChange={setPercentile}
        height={300}
      />

      <div className="grid gap-4 xl:grid-cols-2">
        <AnalyticsChartCard
          timeseries={timeseries}
          isLoading={timeseriesLoading}
          isHourly={isHourly}
          metric="uptime"
          height={240}
        />
        <AnalyticsChartCard
          timeseries={timeseries}
          isLoading={timeseriesLoading}
          isHourly={isHourly}
          metric="volume"
          height={240}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <IncidentStatusCard data={incidents} isLoading={incidentsLoading} />
        <div className="lg:col-span-2">
          <IncidentTrendCard data={incidents} isLoading={incidentsLoading} isHourly={isHourly} />
        </div>
      </div>

      <SloSummaryCard data={slo} isLoading={sloLoading} />

      <div className="grid gap-4 md:grid-cols-2">
        <BreakdownCard tabs={monitorTabs} icon={Timer} isLoading={breakdownLoading} />
        <BreakdownCard tabs={regionTabs} icon={Globe} isLoading={breakdownLoading} />
        <BreakdownCard tabs={statusTabs} icon={Activity} isLoading={breakdownLoading} />
        <BreakdownCard tabs={issuesTabs} icon={AlertTriangle} isLoading={breakdownLoading} />
        <BreakdownCard tabs={periodTabs} icon={CalendarClock} isLoading={timeseriesLoading} />
        <BreakdownCard tabs={budgetTabs} icon={Gauge} isLoading={sloLoading} />
      </div>
    </div>
  );
};

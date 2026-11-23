'use client';

import { useState } from 'react';
import {
  formatCheckStatusLabel,
  formatDuration,
  formatRegionLabel,
  type LatencyPercentile,
} from '@/entities/analytics';
import { ExportSlaReportButton } from '@/features/analytics';
import { DateRangePicker } from '@statter/ui/components/date-range-picker';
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
  const insights = useAnalyticsInsights(timeseries, breakdown);

  const monitorTabs: BreakdownTab[] = [
    {
      value: 'least-reliable',
      label: 'Least reliable',
      items: breakdown?.leastReliable ?? [],
      formatValue: (item) => formatDuration(item.count),
    },
    {
      value: 'slowest',
      label: 'Slowest',
      items: breakdown?.slowest ?? [],
      formatValue: (item) => formatMs(item.count),
    },
    {
      value: 'most-incidents',
      label: 'Most incidents',
      items: insights.incidentsByMonitor,
    },
  ];

  const regionTabs: BreakdownTab[] = [
    {
      value: 'regions',
      label: 'Regions',
      items: breakdown?.byRegion ?? [],
      renderLabel: (item) => formatRegionLabel(item.label),
    },
    {
      value: 'region-errors',
      label: 'Error rate',
      items: insights.errorRateByRegion,
      formatValue: (item) => `${item.count.toFixed(2)}%`,
    },
    {
      value: 'region-latency',
      label: 'Response time',
      items: insights.latencyByRegion,
      formatValue: (item) => formatMs(item.count),
    },
  ];

  const statusTabs: BreakdownTab[] = [
    {
      value: 'statuses',
      label: 'Statuses',
      items: breakdown?.byCheckStatus ?? [],
      renderLabel: (item) => formatCheckStatusLabel(item.label),
    },
    {
      value: 'codes',
      label: 'HTTP codes',
      items: breakdown?.byStatusCode ?? [],
    },
  ];

  const issuesTabs: BreakdownTab[] = [
    {
      value: 'failures',
      label: 'Failure reasons',
      items: breakdown?.failureReasons ?? [],
    },
    {
      value: 'latency-dist',
      label: 'Response-time distribution',
      items: breakdown?.latencyDistribution ?? [],
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <AnalyticsFiltersBar value={filters} onChange={setFilters} />
        <div className="flex flex-wrap items-center gap-2">
          <ExportSlaReportButton
            range={range}
            monitorId={filters.monitorId}
            domain={filters.domain}
          />
          <DateRangePicker value={range} onChange={setRange} />
        </div>
      </div>

      <AnalyticsSummaryCards
        summary={insights.summary}
        slo={slo}
        isLoading={timeseriesLoading || sloLoading}
      />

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
        <BreakdownCard tabs={monitorTabs} isLoading={breakdownLoading} />
        <BreakdownCard tabs={regionTabs} isLoading={breakdownLoading} />
        <BreakdownCard tabs={statusTabs} isLoading={breakdownLoading} />
        <BreakdownCard tabs={issuesTabs} isLoading={breakdownLoading} />
      </div>
    </div>
  );
};

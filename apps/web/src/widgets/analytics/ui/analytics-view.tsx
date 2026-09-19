'use client';

import { useState } from 'react';
import { Activity, AlertTriangle, Globe, Timer } from 'lucide-react';
import {
  formatCheckStatusLabel,
  formatDuration,
  formatRegionLabel,
  type AnalyticsChartMetric,
  type LatencyPercentile,
} from '@/entities/analytics';
import { DateRangePicker } from '@statter/ui/components/date-range-picker';
import { useAnalytics } from '../model/use-analytics';
import { AnalyticsChartCard } from './analytics-chart-card';
import { AnalyticsFiltersBar } from './analytics-filters';
import { BreakdownCard, type BreakdownTab } from './breakdown-card';
import { IncidentKpiCard } from './incident-kpi-card';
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
  const [metric, setMetric] = useState<AnalyticsChartMetric>('latency');
  // p95 is the usual budget target, so it is the sensible default line.
  const [percentile, setPercentile] = useState<LatencyPercentile>('p95');

  const reliabilityTabs: BreakdownTab[] = [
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
  ];

  const regionTabs: BreakdownTab[] = [
    {
      value: 'regions',
      label: 'Regions',
      metricLabel: 'Checks',
      items: breakdown?.byRegion ?? [],
      renderLabel: (item) => formatRegionLabel(item.label),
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <AnalyticsFiltersBar value={filters} onChange={setFilters} />
        <DateRangePicker value={range} onChange={setRange} />
      </div>

      <AnalyticsChartCard
        timeseries={timeseries}
        isLoading={timeseriesLoading}
        isHourly={isHourly}
        metric={metric}
        percentile={percentile}
        onPercentileChange={setPercentile}
        onMetricChange={setMetric}
      />

      <IncidentKpiCard data={incidents} isLoading={incidentsLoading} />
      <SloSummaryCard data={slo} isLoading={sloLoading} />

      <div className="grid gap-4 md:grid-cols-2">
        <BreakdownCard tabs={reliabilityTabs} icon={Timer} isLoading={breakdownLoading} />
        <BreakdownCard tabs={regionTabs} icon={Globe} isLoading={breakdownLoading} />
        <BreakdownCard tabs={statusTabs} icon={Activity} isLoading={breakdownLoading} />
        <BreakdownCard tabs={issuesTabs} icon={AlertTriangle} isLoading={breakdownLoading} />
      </div>
    </div>
  );
};

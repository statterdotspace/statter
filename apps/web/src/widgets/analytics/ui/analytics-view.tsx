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
import { cn } from '@/shared/lib/utils';
import { useAnalytics } from '../model/use-analytics';
import { useAnalyticsInsights } from '../model/use-analytics-insights';
import { AnalyticsChartCard } from './analytics-chart-card';
import { AnalyticsFiltersBar } from './analytics-filters';
import { AnalyticsSummaryCards } from './analytics-summary-cards';
import { BreakdownCard, type BreakdownTab } from './breakdown-card';
import { IncidentStatusCard } from './incident-status-card';
import { IncidentTrendCard } from './incident-trend-card';
import { SloSummaryCard } from './slo-summary-card';

/**
 * Two sections side by side from `lg`, stacked below it. The row draws the
 * hairline above itself; when stacked, the second block draws its own.
 */
const splitRowClass = 'grid gap-x-10 gap-y-5 border-t border-border pt-5 lg:grid-cols-2';
/** Second `DetailsSection` of a row: it already has a top hairline — drop it side by side. */
const splitSecondSectionClass = 'lg:border-t-0 lg:pt-0';
/** Second non-section block (a tabbed breakdown): add the hairline only when stacked. */
const splitSecondBlockClass = 'border-t border-border pt-5 lg:border-t-0 lg:pt-0';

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
    <div className="space-y-6">
      <div className="space-y-3">
        <AnalyticsFiltersBar
          value={filters}
          onChange={setFilters}
          actions={
            <>
              <DateRangePicker value={range} onChange={setRange} />
              <ExportSlaReportButton
                range={range}
                monitorId={filters.monitorId}
                domain={filters.domain}
              />
            </>
          }
        />

        <AnalyticsSummaryCards
          summary={insights.summary}
          slo={slo}
          isLoading={timeseriesLoading || sloLoading}
        />
      </div>

      <AnalyticsChartCard
        timeseries={timeseries}
        isLoading={timeseriesLoading}
        isHourly={isHourly}
        metric="latency"
        percentile={percentile}
        onPercentileChange={setPercentile}
        height={280}
      />

      <div className={splitRowClass}>
        <AnalyticsChartCard
          timeseries={timeseries}
          isLoading={timeseriesLoading}
          isHourly={isHourly}
          metric="uptime"
          height={220}
        />
        <AnalyticsChartCard
          timeseries={timeseries}
          isLoading={timeseriesLoading}
          isHourly={isHourly}
          metric="volume"
          height={220}
          className={splitSecondSectionClass}
        />
      </div>

      <div className={cn(splitRowClass, 'lg:grid-cols-3')}>
        <IncidentStatusCard data={incidents} isLoading={incidentsLoading} />
        <IncidentTrendCard
          data={incidents}
          isLoading={incidentsLoading}
          isHourly={isHourly}
          className={cn(splitSecondSectionClass, 'lg:col-span-2')}
        />
      </div>

      <SloSummaryCard data={slo} isLoading={sloLoading} />

      <div className={splitRowClass}>
        <BreakdownCard title="Monitors" tabs={monitorTabs} isLoading={breakdownLoading} />
        <BreakdownCard
          title="Regions"
          tabs={regionTabs}
          isLoading={breakdownLoading}
          className={splitSecondBlockClass}
        />
      </div>

      <div className={splitRowClass}>
        <BreakdownCard title="Check results" tabs={statusTabs} isLoading={breakdownLoading} />
        <BreakdownCard
          title="Issues"
          tabs={issuesTabs}
          isLoading={breakdownLoading}
          className={splitSecondBlockClass}
        />
      </div>
    </div>
  );
};

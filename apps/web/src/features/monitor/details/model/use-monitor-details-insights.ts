'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { isMonitorRegion } from '@statter/utils';
import { monitorRegionOptions, type MonitorRegion } from '@/entities/monitor';
import { checkApi, incidentApi, monitorApi } from '@/shared/api';
import { useDateFormatter, type DateFormatter } from '@/shared/lib/date';
import {
  bucketForSpanMs,
  dateRangePresetLabel,
  makeDateRangeValue,
  type DateRangeValue,
} from '@/shared/lib/date-range';

export type ChartRegion = MonitorRegion;

export type ChartPoint = { date: string } & Record<ChartRegion, number | null>;

const emptyChartPoint = (date: string): ChartPoint =>
  ({
    date,
    ...Object.fromEntries(monitorRegionOptions.map((region) => [region, null])),
  }) as ChartPoint;

const rangeLabel = (range: DateRangeValue, formatter: DateFormatter): string =>
  range.preset === 'custom'
    ? `${formatter.pattern(range.from, 'LLL d')} – ${formatter.pattern(range.to, 'LLL d, y')}`
    : dateRangePresetLabel(range.preset);

interface UseMonitorDetailsInsightsOptions {
  monitorId: string;
}

const useMonitorDetailsInsights = ({ monitorId }: UseMonitorDetailsInsightsOptions) => {
  const formatter = useDateFormatter();
  const [range, setRange] = useState<DateRangeValue>(() => makeDateRangeValue('last_24h'));
  const spanMs = range.to.getTime() - range.from.getTime();
  const isHourlyRange = bucketForSpanMs(spanMs) === 'hour';
  const timeRangeLabel = rangeLabel(range, formatter);

  // Chart latency for the selected range.
  const statsQuery = useQuery({
    queryKey: ['monitor-stats', monitorId, range.from.getTime(), range.to.getTime()],
    queryFn: () => checkApi.stats(monitorId, { from: range.from, to: range.to }),
    staleTime: 60_000,
  });

  // Headline KPIs use a fixed 30-day window, independent of the chart range.
  const kpiRange = useMemo(() => makeDateRangeValue('last_30d'), []);
  const kpiStatsQuery = useQuery({
    queryKey: ['monitor-stats', monitorId, 'kpi-30d'],
    queryFn: () => checkApi.stats(monitorId, { from: kpiRange.from, to: kpiRange.to }),
    staleTime: 60_000,
  });

  // Uptime/downtime + current status — single incident-based source of truth.
  const summaryQuery = useQuery({
    queryKey: ['monitor-uptime-summary', monitorId],
    queryFn: () => monitorApi.uptimeSummary(monitorId),
    staleTime: 60_000,
  });

  // Real incidents (grouped downtime periods), not raw failed checks.
  const incidentsQuery = useQuery({
    queryKey: ['monitor-incidents', monitorId],
    queryFn: () => incidentApi.list({ monitorId, perPage: 20, page: 1 }),
    staleTime: 60_000,
  });

  const stats = statsQuery.data;
  const kpiStats = kpiStatsQuery.data;
  const summary = summaryQuery.data;

  // Build chart points, one series per region that actually has data.
  const chartData = useMemo<ChartPoint[]>(() => {
    if (!stats?.chart.length) return [];

    const bucketMap = new Map<string, ChartPoint>();
    for (const bucket of stats.chart) {
      const key = bucket.bucket;
      const existing = bucketMap.get(key) ?? emptyChartPoint(key);
      const value = bucket.maxMs ?? bucket.avgMs;
      if (isMonitorRegion(bucket.region)) {
        existing[bucket.region] = value;
      }
      bucketMap.set(key, existing);
    }

    return Array.from(bucketMap.values()).sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );
  }, [stats]);

  const chartRegions = useMemo<ChartRegion[]>(
    () => monitorRegionOptions.filter((r) => chartData.some((p) => p[r] !== null)),
    [chartData]
  );

  const period30d = summary?.periods.find((p) => p.period === 'Last 30 days') ?? null;

  return {
    range,
    setRange,
    isHourlyRange,
    timeRangeLabel,
    isLoading: kpiStatsQuery.isLoading || summaryQuery.isLoading,

    // Headline latency (fixed 30d window, successful checks only)
    minMs: kpiStats?.minMs ?? null,
    avgMs: kpiStats?.avgMs ?? null,
    maxMs: kpiStats?.maxMs ?? null,
    totalChecks: kpiStats?.totalChecks ?? 0,

    // Incident-based uptime (single source of truth)
    uptime30dPct: period30d?.uptimePct ?? null,
    downtime30dSeconds: period30d?.downtimeSeconds ?? null,
    hasUptimeData: (kpiStats?.totalChecks ?? 0) > 0,

    // 30-day daily bar + period table (both incident-based)
    dailyUptime: summary?.daily ?? [],
    periodStats: summary?.periods ?? [],
    isSummaryLoading: summaryQuery.isLoading,

    // Real incidents
    incidents: incidentsQuery.data?.data ?? [],
    isIncidentsLoading: incidentsQuery.isLoading,

    // Chart (selected range)
    chartData,
    chartRegions,
    isChartLoading: statsQuery.isLoading,
  };
};

export { useMonitorDetailsInsights };

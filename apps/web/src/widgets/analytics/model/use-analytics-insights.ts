'use client';

import { useMemo } from 'react';
import {
  formatRegionLabel,
  type AnalyticsBreakdownResponse,
  type AnalyticsTimeseriesResponse,
  type BreakdownItem,
} from '@/entities/analytics';

export interface AnalyticsSummary {
  totalChecks: number;
  upChecks: number;
  downChecks: number;
  uptimePct: number | null;
  avgLatencyMs: number | null;
  peakLatencyMs: number | null;
  errorRatePct: number | null;
  regionsCovered: number;
  bucketsCovered: number;
}

export interface AnalyticsInsights {
  summary: AnalyticsSummary;
  errorRateByRegion: BreakdownItem[];
  latencyByRegion: BreakdownItem[];
  incidentsByMonitor: BreakdownItem[];
}

const EMPTY_SUMMARY: AnalyticsSummary = {
  totalChecks: 0,
  upChecks: 0,
  downChecks: 0,
  uptimePct: null,
  avgLatencyMs: null,
  peakLatencyMs: null,
  errorRatePct: null,
  regionsCovered: 0,
  bucketsCovered: 0,
};

const round = (value: number, digits = 2): number => Number(value.toFixed(digits));

export const useAnalyticsInsights = (
  timeseries: AnalyticsTimeseriesResponse | undefined,
  breakdown: AnalyticsBreakdownResponse | undefined
): AnalyticsInsights => {
  return useMemo(() => {
    const buckets = timeseries?.chart ?? [];

    const summary = ((): AnalyticsSummary => {
      if (buckets.length === 0) return EMPTY_SUMMARY;

      let totalChecks = 0;
      let upChecks = 0;
      let downChecks = 0;
      let latencyWeight = 0;
      let latencySum = 0;
      let peakLatencyMs: number | null = null;
      const regions = new Set<string>();
      const bucketKeys = new Set<string>();

      for (const row of buckets) {
        totalChecks += row.totalChecks;
        upChecks += row.upChecks;
        downChecks += row.downChecks;
        regions.add(row.region);
        bucketKeys.add(row.bucket);

        if (row.avgMs != null && row.totalChecks > 0) {
          latencySum += row.avgMs * row.totalChecks;
          latencyWeight += row.totalChecks;
        }
        if (row.maxMs != null) {
          peakLatencyMs = peakLatencyMs == null ? row.maxMs : Math.max(peakLatencyMs, row.maxMs);
        }
      }

      return {
        totalChecks,
        upChecks,
        downChecks,
        uptimePct: totalChecks > 0 ? round((upChecks / totalChecks) * 100, 3) : null,
        avgLatencyMs: latencyWeight > 0 ? Math.round(latencySum / latencyWeight) : null,
        peakLatencyMs,
        errorRatePct: totalChecks > 0 ? round((downChecks / totalChecks) * 100) : null,
        regionsCovered: regions.size,
        bucketsCovered: bucketKeys.size,
      };
    })();

    const errorRateByRegion: BreakdownItem[] = (breakdown?.byRegion ?? [])
      .map((item) => ({
        key: item.key,
        label: formatRegionLabel(item.label),
        count: item.count > 0 ? round(((item.downCount ?? 0) / item.count) * 100) : 0,
        downCount: item.downCount,
      }))
      .sort((a, b) => b.count - a.count);

    const latencyByRegion: BreakdownItem[] = (breakdown?.byRegion ?? [])
      .filter((item) => item.p95Ms != null)
      .map((item) => ({
        key: item.key,
        label: formatRegionLabel(item.label),
        count: item.p95Ms ?? 0,
      }))
      .sort((a, b) => b.count - a.count);

    const incidentsByMonitor: BreakdownItem[] = (breakdown?.leastReliable ?? [])
      .filter((item) => (item.downCount ?? 0) > 0)
      .map((item) => ({ key: item.key, label: item.label, count: item.downCount ?? 0 }))
      .sort((a, b) => b.count - a.count);

    return { summary, errorRateByRegion, latencyByRegion, incidentsByMonitor };
  }, [timeseries, breakdown]);
};

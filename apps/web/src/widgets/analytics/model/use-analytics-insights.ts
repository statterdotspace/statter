'use client';

import { useMemo } from 'react';
import {
  formatRegionLabel,
  type AnalyticsBreakdownResponse,
  type AnalyticsTimeseriesResponse,
  type BreakdownItem,
  type SloSummaryResponse,
} from '@/entities/analytics';

/** Headline numbers for the KPI strip, derived from the timeseries buckets. */
export interface AnalyticsSummary {
  totalChecks: number;
  upChecks: number;
  downChecks: number;
  /** Share of successful checks, or `null` when nothing was checked. */
  uptimePct: number | null;
  /** Check-weighted mean latency across every region. */
  avgLatencyMs: number | null;
  /** Worst bucket p95 — the slow tail users actually feel. */
  peakLatencyMs: number | null;
  errorRatePct: number | null;
  regionsCovered: number;
  bucketsCovered: number;
}

export interface AnalyticsInsights {
  summary: AnalyticsSummary;
  /** `count` carries the failure rate in percent. */
  errorRateByRegion: BreakdownItem[];
  /** `count` carries the number of incidents in range. */
  incidentsByMonitor: BreakdownItem[];
  /** `count` carries checks, grouped into 2xx / 3xx / 4xx / 5xx / n/a. */
  statusClasses: BreakdownItem[];
  /** `label` carries the bucket ISO string, `count` the checks in it. */
  busiestPeriods: BreakdownItem[];
  /** `label` carries the bucket ISO string, `count` the failed checks in it. */
  worstPeriods: BreakdownItem[];
  /** `count` carries the error-budget burn in percent. */
  budgetBurnByMonitor: BreakdownItem[];
  /** `count` carries downtime seconds per monitor. */
  downtimeByMonitor: BreakdownItem[];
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

/** `404` → `4xx`, `null` → `n/a`. */
const statusClassOf = (code: string): string => {
  const numeric = Number(code);
  if (!Number.isFinite(numeric) || numeric <= 0) return 'No response';
  return `${Math.floor(numeric / 100)}xx`;
};

const statusClassOrder = ['2xx', '3xx', '1xx', '4xx', '5xx', 'No response'];

/**
 * Everything the analytics page shows that the API does not return directly:
 * the KPI strip and the derived breakdowns (error rate per region, HTTP status
 * classes, busiest / worst time buckets).
 */
export const useAnalyticsInsights = (
  timeseries: AnalyticsTimeseriesResponse | undefined,
  breakdown: AnalyticsBreakdownResponse | undefined,
  slo: SloSummaryResponse | undefined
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

    const incidentsByMonitor: BreakdownItem[] = (breakdown?.leastReliable ?? [])
      .filter((item) => (item.downCount ?? 0) > 0)
      .map((item) => ({ key: item.key, label: item.label, count: item.downCount ?? 0 }))
      .sort((a, b) => b.count - a.count);

    const statusClasses: BreakdownItem[] = (() => {
      const totals = new Map<string, number>();
      for (const item of breakdown?.byStatusCode ?? []) {
        const group = statusClassOf(item.key);
        totals.set(group, (totals.get(group) ?? 0) + item.count);
      }
      return [...totals.entries()]
        .map(([group, count]) => ({ key: group, label: group, count }))
        .sort((a, b) => {
          const byOrder = statusClassOrder.indexOf(a.key) - statusClassOrder.indexOf(b.key);
          return byOrder !== 0 ? byOrder : b.count - a.count;
        });
    })();

    const perBucket = new Map<string, { total: number; down: number }>();
    for (const row of buckets) {
      const entry = perBucket.get(row.bucket) ?? { total: 0, down: 0 };
      entry.total += row.totalChecks;
      entry.down += row.downChecks;
      perBucket.set(row.bucket, entry);
    }

    const busiestPeriods: BreakdownItem[] = [...perBucket.entries()]
      .map(([bucket, value]) => ({ key: bucket, label: bucket, count: value.total }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const worstPeriods: BreakdownItem[] = [...perBucket.entries()]
      .filter(([, value]) => value.down > 0)
      .map(([bucket, value]) => ({
        key: bucket,
        label: bucket,
        count: value.down,
        downCount: value.total,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const sloMonitors = slo?.monitors ?? [];

    const budgetBurnByMonitor: BreakdownItem[] = sloMonitors
      .filter((monitor) => monitor.errorBudgetBurnPct > 0)
      .map((monitor) => ({
        key: monitor.monitorId,
        label: monitor.monitorName,
        count: round(monitor.errorBudgetBurnPct),
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const downtimeByMonitor: BreakdownItem[] = sloMonitors
      .filter((monitor) => monitor.downSeconds > 0)
      .map((monitor) => ({
        key: monitor.monitorId,
        label: monitor.monitorName,
        count: monitor.downSeconds,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    return {
      summary,
      errorRateByRegion,
      incidentsByMonitor,
      statusClasses,
      busiestPeriods,
      worstPeriods,
      budgetBurnByMonitor,
      downtimeByMonitor,
    };
  }, [timeseries, breakdown, slo]);
};

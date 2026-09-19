'use client';

import { useMemo } from 'react';
import type { ChartConfig } from '@statter/ui/components/chart';
import {
  formatRegionLabel,
  readLatencyPercentile,
  type AnalyticsChartMetric,
  type AnalyticsTimeseriesResponse,
  type LatencyPercentile,
} from '@/entities/analytics';

export interface ChartSeries {
  key: string;
  label: string;
}

export interface AnalyticsChartModel {
  data: Array<Record<string, string | number | null>>;
  series: ChartSeries[];
  config: ChartConfig;
  unit: 'ms' | '%' | '';
}

const REGION_ORDER = ['eu', 'ua', 'us', 'asia'] as const;

// Кольори через ті самі CSS-змінні, що й на сторінці монітора.
const REGION_COLORS: Record<string, string> = {
  eu: 'var(--primary)',
  ua: 'var(--chart-2)',
  us: 'var(--chart-3)',
  asia: 'var(--chart-1)',
};

export const useAnalyticsChart = (
  timeseries: AnalyticsTimeseriesResponse | undefined,
  metric: AnalyticsChartMetric,
  percentile: LatencyPercentile = 'p95'
): AnalyticsChartModel => {
  return useMemo(() => {
    const buckets = timeseries?.chart ?? [];

    // Групуємо сирі (bucket, region) рядки по мітці часу.
    const byBucket = new Map<string, typeof buckets>();
    for (const row of buckets) {
      const list = byBucket.get(row.bucket) ?? [];
      list.push(row);
      byBucket.set(row.bucket, list);
    }
    const sortedBuckets = [...byBucket.entries()].sort(([a], [b]) => a.localeCompare(b));

    if (metric === 'latency') {
      const presentRegions = REGION_ORDER.filter((region) =>
        buckets.some((row) => row.region === region)
      );
      const series: ChartSeries[] = presentRegions.map((region) => ({
        key: region,
        label: formatRegionLabel(region),
      }));
      const config: ChartConfig = Object.fromEntries(
        presentRegions.map((region) => [
          region,
          { label: formatRegionLabel(region), color: REGION_COLORS[region] ?? 'var(--primary)' },
        ])
      );
      const data = sortedBuckets.map(([bucket, rows]) => {
        const point: Record<string, string | number | null> = { date: bucket };
        for (const region of presentRegions) {
          const row = rows.find((r) => r.region === region);
          // Fall back to the average when a bucket has no value at that
          // percentile — a thin bucket should not punch a hole in the line.
          point[region] = row ? (readLatencyPercentile(row, percentile) ?? row.avgMs) : null;
        }
        return point;
      });
      return { data, series, config, unit: 'ms' };
    }

    if (metric === 'uptime') {
      const series: ChartSeries[] = [{ key: 'uptime', label: 'Uptime' }];
      const config: ChartConfig = { uptime: { label: 'Uptime', color: 'var(--primary)' } };
      const data = sortedBuckets.map(([bucket, rows]) => {
        const total = rows.reduce((acc, r) => acc + r.totalChecks, 0);
        const up = rows.reduce((acc, r) => acc + r.upChecks, 0);
        const pct = total > 0 ? Number(((up / total) * 100).toFixed(2)) : null;
        return { date: bucket, uptime: pct };
      });
      return { data, series, config, unit: '%' };
    }

    // volume
    const series: ChartSeries[] = [
      { key: 'up', label: 'Up' },
      { key: 'down', label: 'Down' },
    ];
    const config: ChartConfig = {
      up: { label: 'Up', color: 'var(--primary)' },
      down: { label: 'Down', color: 'var(--chart-2)' },
    };
    const data = sortedBuckets.map(([bucket, rows]) => ({
      date: bucket,
      up: rows.reduce((acc, r) => acc + r.upChecks, 0),
      down: rows.reduce((acc, r) => acc + r.downChecks, 0),
    }));
    return { data, series, config, unit: '' };
  }, [timeseries, metric, percentile]);
};

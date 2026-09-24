import type {
  AnalyticsChartMetric,
  AnalyticsPeriod,
  LatencyPercentile,
  TimeseriesBucket,
} from '../model/types';

export const analyticsPeriodOptions: { value: AnalyticsPeriod; label: string }[] = [
  { value: '1d', label: 'Last 24 hours' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
];

export const analyticsChartMetricOptions: { value: AnalyticsChartMetric; label: string }[] = [
  { value: 'latency', label: 'Latency' },
  { value: 'uptime', label: 'Uptime' },
  { value: 'volume', label: 'Checks' },
];

const regionLabels: Record<string, string> = {
  eu: 'EU',
  ua: 'UA',
  us: 'US',
  asia: 'Asia',
};

const checkStatusLabels: Record<string, string> = {
  up: 'Up',
  down: 'Down',
  degraded: 'Degraded',
  timeout: 'Timeout',
};

export const formatRegionLabel = (region: string): string =>
  regionLabels[region] ?? region.toUpperCase();

export const formatCheckStatusLabel = (status: string): string =>
  checkStatusLabels[status] ?? status;

export const formatMonitorTypeLabel = (type: string): string => type.toUpperCase();

export const formatCount = (value: number): string => new Intl.NumberFormat('en-US').format(value);

export const formatDuration = (seconds: number | null | undefined): string => {
  if (seconds == null) return '—';
  const abs = Math.abs(seconds);
  if (abs < 60) return `${Math.round(seconds)}s`;
  if (abs < 3600) return `${Math.round(seconds / 60)}m`;
  if (abs < 86400) return `${(seconds / 3600).toFixed(1)}h`;
  return `${(seconds / 86400).toFixed(1)}d`;
};

export const formatUptime = (pct: number): string => `${pct.toFixed(3)}%`;

export const formatSignedChange = (pct: number | null): string => {
  if (pct == null) return '—';
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toFixed(1)}%`;
};

/** Latency options offered by the latency chart. */
export const latencyPercentileOptions: {
  value: LatencyPercentile;
  label: string;
  hint: string;
}[] = [
  { value: 'min', label: 'Minimum', hint: 'Fastest response time.' },
  { value: 'avg', label: 'Average', hint: 'Mean response time.' },
  { value: 'p95', label: 'Maximum', hint: 'The slowest 5% boundary.' },
];

/** Reads the selected percentile off a timeseries bucket. */
export const readLatencyPercentile = (
  bucket: Pick<TimeseriesBucket, 'minMs' | 'avgMs' | 'maxMs'>,
  percentile: LatencyPercentile
): number | null => {
  switch (percentile) {
    case 'min':
      return bucket.minMs;
    case 'avg':
      return bucket.avgMs;
    case 'p95':
      return bucket.maxMs;
    default:
      return bucket.maxMs;
  }
};

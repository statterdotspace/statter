export type AnalyticsPeriod = '1d' | '7d' | '30d' | '90d';

export interface SloMonitorRow {
  monitorId: string;
  monitorName: string;
  projectId: string;
  sloTargetPct: number;
  actualUptimePct: number;
  totalSeconds: number;
  downSeconds: number;
  errorBudgetSeconds: number;
  errorBudgetRemainingSeconds: number;
  errorBudgetBurnPct: number;
  isBreaching: boolean;
}

export interface SloSummaryResponse {
  period: AnalyticsPeriod;
  from: string;
  to: string;
  averageUptimePct: number;
  breachingCount: number;
  monitors: SloMonitorRow[];
}

export interface IncidentKpiTrendPoint {
  bucket: string;
  incidentCount: number;
}

export interface IncidentKpiResponse {
  period: AnalyticsPeriod;
  from: string;
  to: string;
  totalIncidents: number;
  openIncidents: number;
  resolvedIncidents: number;
  mttrSeconds: number | null;
  mtbfSeconds: number | null;
  trend: IncidentKpiTrendPoint[];
  previousPeriodIncidents: number | null;
  incidentCountChangePct: number | null;
}

export type AnalyticsChartMetric = 'latency' | 'uptime' | 'volume';

export interface TimeseriesBucket {
  bucket: string;
  region: string;
  avgMs: number | null;
  /**
   * The full percentile ladder. An average of 120 ms hides the one request in
   * a hundred that takes six seconds — and that is the one support hears about.
   */
  p50Ms: number | null;
  p75Ms: number | null;
  p90Ms: number | null;
  p95Ms: number | null;
  p99Ms: number | null;
  upChecks: number;
  downChecks: number;
  totalChecks: number;
}

/** Which line the latency chart draws. */
export type LatencyPercentile = 'avg' | 'p50' | 'p75' | 'p90' | 'p95' | 'p99';

export interface AnalyticsTimeseriesResponse {
  period: AnalyticsPeriod;
  from: string;
  to: string;
  chart: TimeseriesBucket[];
}

export interface BreakdownItem {
  key: string;
  label: string;
  count: number;
  downCount?: number;
}

export interface AnalyticsBreakdownResponse {
  period: AnalyticsPeriod;
  from: string;
  to: string;
  byRegion: BreakdownItem[];
  byCheckStatus: BreakdownItem[];
  byStatusCode: BreakdownItem[];
  /** `count` carries: downtime seconds (leastReliable), p95 ms (slowest), or checks. */
  leastReliable: BreakdownItem[];
  slowest: BreakdownItem[];
  failureReasons: BreakdownItem[];
  latencyDistribution: BreakdownItem[];
}

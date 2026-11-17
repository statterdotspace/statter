export type AnalyticsPeriod = '1d' | '7d' | '30d' | '90d';

export interface SloMonitorRow {
  monitorId: string;
  monitorName: string;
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
  minMs: number | null;
  avgMs: number | null;
  maxMs: number | null;
  upChecks: number;
  downChecks: number;
  totalChecks: number;
}

/** Which line the latency chart draws. */
export type LatencyPercentile = 'min' | 'avg' | 'p95';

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
  /** Set on region rows: p95 latency of successful checks, in ms. */
  p95Ms?: number;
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

export type CheckStatus = 'up' | 'down' | 'degraded' | 'timeout';

export interface Check {
  id: string;
  monitorId: string;
  checkedAt: string;
  status: CheckStatus;
  statusCode: number | null;
  latencyMs: number | null;
  region: 'eu' | 'ua';
  responseSizeBytes: number | null;
  errorMessage: string | null;

  // Where the time actually went. Null on check types that cannot measure it.
  dnsMs: number | null;
  tcpMs: number | null;
  tlsMs: number | null;
  ttfbMs: number | null;
  transferMs: number | null;
}

export interface CheckListQuery {
  page?: number;
  limit?: number;
}

export interface CheckHistoryQuery {
  days?: number;
  limit?: number;
}

export type StatsPeriod = '24h' | '7d' | '30d';

export interface StatsChartBucket {
  bucket: string;
  region: string;
  avgMs: number | null;
  p95Ms: number | null;
  totalChecks: number;
  upChecks: number;
}

export interface StatsDailyUptime {
  day: string;
  uptimePct: number;
  totalChecks: number;
}

export interface MonitorStats {
  uptimePct: number;
  downtimeMinutes: number;
  // Averages hide outages — the whole ladder is tracked, not just one number.
  avgMs: number | null;
  p50Ms: number | null;
  p75Ms: number | null;
  p90Ms: number | null;
  p95Ms: number | null;
  p99Ms: number | null;
  totalChecks: number;
  upChecks: number;
  downChecks: number;
  timeoutChecks: number;
  degradedChecks: number;
  chart: StatsChartBucket[];
  dailyUptime: StatsDailyUptime[];
}

/** The five layers a request spends its time in, in the order it spends it. */
export type RequestPhase = 'dns' | 'tcp' | 'tls' | 'ttfb' | 'transfer';

export interface WaterfallPhase {
  phase: RequestPhase | string;
  avgMs: number | null;
  p50Ms: number | null;
  p95Ms: number | null;
  p99Ms: number | null;
  /** Share of the summed phase time, 0–100. */
  sharePct: number;
}

/**
 * One number tells you something is wrong; five tell you what to go and fix.
 */
export interface RequestWaterfall {
  from: string;
  to: string;
  /** Checks that carried phase timings — non-HTTP checks are excluded. */
  sampledChecks: number;
  avgTotalMs: number | null;
  phases: WaterfallPhase[];
}

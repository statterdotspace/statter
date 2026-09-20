export class ChartBucket {
  bucket!: string;
  region!: string;
  avgMs!: number | null;
  p95Ms!: number | null;
  totalChecks!: number;
  upChecks!: number;
}

export class DailyUptimeBar {
  day!: string;
  uptimePct!: number;
  totalChecks!: number;
}

export class MonitorStatsResponse {
  uptimePct!: number;
  downtimeMinutes!: number;

  // Averages hide outages — the whole ladder is tracked, not just one number.
  avgMs!: number | null;
  p50Ms!: number | null;
  p75Ms!: number | null;
  p90Ms!: number | null;
  p95Ms!: number | null;
  p99Ms!: number | null;

  totalChecks!: number;
  upChecks!: number;
  downChecks!: number;
  timeoutChecks!: number;
  degradedChecks!: number;

  chart!: ChartBucket[];
  dailyUptime!: DailyUptimeBar[];
}

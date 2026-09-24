export class ChartBucket {
  bucket!: string;
  region!: string;
  minMs!: number | null;
  avgMs!: number | null;
  maxMs!: number | null;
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

  minMs!: number | null;
  avgMs!: number | null;
  maxMs!: number | null;

  totalChecks!: number;
  upChecks!: number;
  downChecks!: number;
  timeoutChecks!: number;
  degradedChecks!: number;

  chart!: ChartBucket[];
  dailyUptime!: DailyUptimeBar[];
}

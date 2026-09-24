export class TimeseriesBucket {
  bucket!: string;
  region!: string;
  avgMs!: number | null;
  /**
   * The full percentile ladder. An average of 120 ms hides the one request in
   * a hundred that takes six seconds — and that request is what the support
   * inbox is reacting to.
   */
  p50Ms!: number | null;
  p75Ms!: number | null;
  p90Ms!: number | null;
  p95Ms!: number | null;
  p99Ms!: number | null;
  upChecks!: number;
  downChecks!: number;
  totalChecks!: number;
}

export class AnalyticsTimeseriesResponseDto {
  period!: string;
  from!: string;
  to!: string;
  chart!: TimeseriesBucket[];
}

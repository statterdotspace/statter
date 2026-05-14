export interface TimeseriesBucket {
  bucket: string;
  region: string;
  avgMs: number | null;
  p95Ms: number | null;
  upChecks: number;
  downChecks: number;
  totalChecks: number;
}

export interface AnalyticsTimeseriesResponseDto {
  period: string;
  from: string;
  to: string;
  chart: TimeseriesBucket[];
}

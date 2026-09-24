export class TimeseriesBucket {
  bucket!: string;
  region!: string;
  minMs!: number | null;
  avgMs!: number | null;
  maxMs!: number | null;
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

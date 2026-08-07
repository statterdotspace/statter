export interface BreakdownItem {
  key: string;
  label: string;
  count: number;
  downCount?: number;
}

export interface AnalyticsBreakdownResponseDto {
  period: string;
  from: string;
  to: string;
  byRegion: BreakdownItem[];
  byCheckStatus: BreakdownItem[];
  byStatusCode: BreakdownItem[];
  leastReliable: BreakdownItem[];
  slowest: BreakdownItem[];
  failureReasons: BreakdownItem[];
  latencyDistribution: BreakdownItem[];
}

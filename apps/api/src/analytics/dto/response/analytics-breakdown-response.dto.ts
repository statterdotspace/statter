export class BreakdownItem {
  key!: string;
  label!: string;
  count!: number;
  downCount?: number;
  /** Set on region rows: p95 latency of successful checks, in ms. */
  p95Ms?: number;
}

export class AnalyticsBreakdownResponseDto {
  period!: string;
  from!: string;
  to!: string;
  byRegion!: BreakdownItem[];
  byCheckStatus!: BreakdownItem[];
  byStatusCode!: BreakdownItem[];
  leastReliable!: BreakdownItem[];
  slowest!: BreakdownItem[];
  failureReasons!: BreakdownItem[];
  latencyDistribution!: BreakdownItem[];
}

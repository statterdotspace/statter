export class BreakdownItem {
  key!: string;
  label!: string;
  count!: number;
  downCount?: number;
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

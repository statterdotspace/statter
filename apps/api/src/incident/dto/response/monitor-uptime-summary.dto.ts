export class MonitorPeriodStatDto {
  /** Human label: "Last 24 hours", "Last 7 days", … */
  period!: string;
  uptimePct!: number;
  downtimeSeconds!: number;
  incidents!: number;
  longestSeconds!: number;
  avgSeconds!: number;
}

export class MonitorDailyUptimeDto {
  day!: string;
  uptimePct!: number;
  downtimeSeconds!: number;
  /** Real elapsed seconds covered by this day (today is partial). */
  daySeconds!: number;
  hasData!: boolean;
}

export class MonitorCurrentStatusDto {
  status!: 'up' | 'down';
  since!: string;
}

export class MonitorUptimeSummaryDto {
  current!: MonitorCurrentStatusDto;
  periods!: MonitorPeriodStatDto[];
  daily!: MonitorDailyUptimeDto[];
}

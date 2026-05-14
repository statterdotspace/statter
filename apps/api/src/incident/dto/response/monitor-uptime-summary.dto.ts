export interface MonitorPeriodStatDto {
  /** Human label: "Last 24 hours", "Last 7 days", … */
  period: string;
  uptimePct: number;
  downtimeSeconds: number;
  incidents: number;
  longestSeconds: number;
  avgSeconds: number;
}

export interface MonitorDailyUptimeDto {
  day: string;
  uptimePct: number;
  downtimeSeconds: number;
  /** Real elapsed seconds covered by this day (today is partial). */
  daySeconds: number;
  hasData: boolean;
}

export interface MonitorCurrentStatusDto {
  status: 'up' | 'down';
  since: string;
}

export interface MonitorUptimeSummaryDto {
  current: MonitorCurrentStatusDto;
  periods: MonitorPeriodStatDto[];
  daily: MonitorDailyUptimeDto[];
}

export interface MonitorPeriodStatRaw {
  label: string;
  ord: string | number;
  window_seconds: string | number;
  incidents: string | number;
  downtime_seconds: string | number;
  longest_seconds: string | number;
  avg_seconds: string | number;
}

export interface MonitorDailyUptimeRaw {
  day: string;
  day_seconds: string | number;
  downtime_seconds: string | number;
}

export type ListIncidentsParams = {
  page: number;
  perPage: number;
  monitorId?: string;
  projectId?: string;
  status?: 'open' | 'resolved';
  search?: string;
  sortOrder?: 'ASC' | 'DESC';
};

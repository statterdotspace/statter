import { IncidentSeverity, IncidentTrigger, MonitorRegion } from '@statter/database';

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

export interface MonitorsDailyUptimeRaw extends MonitorDailyUptimeRaw {
  monitor_id: string;
  /** Checks seen that day, raw rows and rolled-up days together. 0 = unmonitored. */
  observed_checks: string | number;
}

export type ListIncidentsParams = {
  page: number;
  perPage: number;
  monitorId?: string;
  tagId?: string;
  status?: 'open' | 'resolved';
  severity?: IncidentSeverity;
  /** `true` = only unacknowledged, `false` = only acknowledged. */
  acknowledged?: boolean;
  assigneeId?: string;
  search?: string;
  sortOrder?: 'ASC' | 'DESC';
};

/** Everything the caller decided about an incident before it was written. */
export type OpenIncidentDetails = {
  trigger?: IncidentTrigger;
  severity?: IncidentSeverity;
  summary?: string | null;
  escalationPolicyId?: string | null;
  /** When the first escalation tier is due. Null = nothing armed. */
  escalationNextAt?: Date | null;
  /** Regions that had independently confirmed the failure. */
  affectedRegions?: MonitorRegion[];
};

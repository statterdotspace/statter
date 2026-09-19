import { IncidentOrm, MonitorOrm } from '@statter/database';

export const INCIDENT_OPENED_EVENT = 'incident.opened';
export const INCIDENT_RESOLVED_EVENT = 'incident.resolved';
export const INCIDENT_ACKNOWLEDGED_EVENT = 'incident.acknowledged';

export interface IncidentOpenedEvent {
  workspaceId: string;
  incident: IncidentOrm;
  monitor: MonitorOrm;
}

export interface IncidentResolvedEvent {
  workspaceId: string;
  incident: IncidentOrm;
  monitor: MonitorOrm;
  /** Wall-clock length of the outage, for the "resolved after 6m 12s" line. */
  durationSeconds: number;
}

export interface IncidentAcknowledgedEvent {
  workspaceId: string;
  incident: IncidentOrm;
  acknowledgedById: string;
}

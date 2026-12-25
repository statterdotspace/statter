import type { Incident, IncidentPhase } from '../model/types';

export const getIncidentPhase = (
  incident: Pick<Incident, 'status' | 'acknowledgedAt'>
): IncidentPhase => {
  if (incident.status === 'resolved') return 'resolved';
  return incident.acknowledgedAt ? 'acknowledged' : 'unacknowledged';
};

/** An open incident nobody owns yet, or any open SEV-1, gets a highlighted row. */
export const isIncidentAlarming = (
  incident: Pick<Incident, 'status' | 'acknowledgedAt' | 'severity'>
): boolean =>
  incident.status === 'open' && (!incident.acknowledgedAt || incident.severity === 'sev1');

/** Seconds between the start and the resolution, or until now while still open. */
export const getIncidentDurationSeconds = (
  incident: Pick<Incident, 'startedAt' | 'resolvedAt'>,
  now: number = Date.now()
): number => {
  const end = incident.resolvedAt ? new Date(incident.resolvedAt).getTime() : now;
  return Math.max(0, Math.floor((end - new Date(incident.startedAt).getTime()) / 1000));
};

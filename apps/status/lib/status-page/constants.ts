import type {
  ComponentStatus,
  StatusPageIncidentImpact,
  StatusPageIncidentStatus,
} from './types';

export const COMPONENT_STATUS_LABEL: Record<ComponentStatus, string> = {
  operational: 'Operational',
  under_maintenance: 'Under maintenance',
  degraded: 'Degraded performance',
  partial_outage: 'Partial outage',
  major_outage: 'Major outage',
  unknown: 'Unknown',
};

export const COMPONENT_STATUS_DOT: Record<ComponentStatus, string> = {
  operational: 'bg-emerald-500',
  under_maintenance: 'bg-blue-500',
  degraded: 'bg-amber-500',
  partial_outage: 'bg-orange-500',
  major_outage: 'bg-rose-500',
  unknown: 'bg-neutral-400',
};

export const INCIDENT_STATUS_LABEL: Record<StatusPageIncidentStatus, string> = {
  investigating: 'Investigating',
  identified: 'Identified',
  monitoring: 'Monitoring',
  resolved: 'Resolved',
};

export const INCIDENT_IMPACT_LABEL: Record<StatusPageIncidentImpact, string> = {
  none: 'No impact',
  minor: 'Minor',
  major: 'Major',
  critical: 'Critical',
};

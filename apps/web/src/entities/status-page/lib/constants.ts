import { Activity, Crosshair, Search, ShieldCheck } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type {
  ComponentStatus,
  StatusPageIncidentImpact,
  StatusPageIncidentStatus,
  StatusPageLayout,
} from '../model/types';

export const COMPONENT_STATUS_LABEL: Record<ComponentStatus, string> = {
  operational: 'Operational',
  under_maintenance: 'Under maintenance',
  degraded: 'Degraded performance',
  partial_outage: 'Partial outage',
  major_outage: 'Major outage',
  unknown: 'Unknown',
};

/** Tailwind text/background pairs, kept together so a status always reads the same. */
export const COMPONENT_STATUS_CLASS: Record<ComponentStatus, string> = {
  operational: 'text-emerald-600 bg-emerald-500/10',
  under_maintenance: 'text-blue-600 bg-blue-500/10',
  degraded: 'text-amber-600 bg-amber-500/10',
  partial_outage: 'text-orange-600 bg-orange-500/10',
  major_outage: 'text-rose-600 bg-rose-500/10',
  unknown: 'text-neutral-500 bg-neutral-500/10',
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

/** The single source of truth for how an incident stage is pictured. Pair with `INCIDENT_STATUS_LABEL`. */
export const INCIDENT_STATUS_ICON: Record<StatusPageIncidentStatus, LucideIcon> = {
  investigating: Search,
  identified: Crosshair,
  monitoring: Activity,
  resolved: ShieldCheck,
};

/** What each stage tells subscribers, shown under the preview. */
export const INCIDENT_STATUS_DESCRIPTION: Record<StatusPageIncidentStatus, string> = {
  investigating: 'Subscribers see that you know and are looking into it',
  identified: 'Subscribers see that the cause is known and a fix is underway',
  monitoring: 'Subscribers see that a fix is out and you are watching it',
  resolved: 'Closes the incident and returns its components to operational',
};

/** Order operators publish updates in; also the order shown in the picker. */
export const INCIDENT_STATUS_FLOW: StatusPageIncidentStatus[] = [
  'investigating',
  'identified',
  'monitoring',
  'resolved',
];

export const INCIDENT_IMPACT_LABEL: Record<StatusPageIncidentImpact, string> = {
  none: 'No impact',
  minor: 'Minor',
  major: 'Major',
  critical: 'Critical',
};

export const INCIDENT_IMPACT_CLASS: Record<StatusPageIncidentImpact, string> = {
  none: 'text-neutral-600 bg-neutral-500/10 dark:text-neutral-400 dark:bg-neutral-400/10',
  minor: 'text-amber-600 bg-amber-500/10 dark:text-amber-400 dark:bg-amber-400/10',
  major: 'text-orange-600 bg-orange-500/10 dark:text-orange-400 dark:bg-orange-400/10',
  critical: 'text-rose-600 bg-rose-500/10 dark:text-rose-400 dark:bg-rose-400/10',
};

export const LAYOUT_LABEL: Record<StatusPageLayout, string> = {
  simple: 'Simple',
  cards: 'Cards',
  compact: 'Compact',
};

export const LAYOUT_DESCRIPTION: Record<StatusPageLayout, string> = {
  simple: 'One flat list of components, separated by thin rules.',
  cards: 'Each group in its own card with a summary header.',
  compact: 'Dense rows sized for pages with many components.',
};

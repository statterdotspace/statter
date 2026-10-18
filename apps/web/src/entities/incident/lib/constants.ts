import type {
  IncidentEventType,
  IncidentSeverity,
  IncidentStatus,
  IncidentTrigger,
} from '../model/types';

export const incidentStatusOptions: IncidentStatus[] = ['open', 'resolved'];

export const incidentStatusClass: Record<IncidentStatus, string> = {
  open: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-700 dark:bg-rose-900/50 dark:text-rose-300',
  resolved:
    'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300',
};

export const incidentCauseClass: Record<string, string> = {
  down: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-700 dark:bg-rose-900/50 dark:text-rose-300',
  degraded:
    'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-700 dark:bg-amber-900/50 dark:text-amber-300',
  timeout:
    'border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-700 dark:bg-orange-900/50 dark:text-orange-300',
};

export const incidentSeverityOptions: IncidentSeverity[] = ['sev1', 'sev2', 'sev3'];

/** Rendered as SEV-1 rather than the wire value. */
export const incidentSeverityLabel: Record<IncidentSeverity, string> = {
  sev1: 'SEV-1',
  sev2: 'SEV-2',
  sev3: 'SEV-3',
};

export const incidentSeverityClass: Record<IncidentSeverity, string> = {
  sev1: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-700 dark:bg-rose-900/50 dark:text-rose-300',
  sev2: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-700 dark:bg-amber-900/50 dark:text-amber-300',
  sev3: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-700 dark:bg-sky-900/50 dark:text-sky-300',
};

export const incidentTriggerOptions: IncidentTrigger[] = ['availability', 'latency', 'ssl'];

export const incidentTriggerLabel: Record<IncidentTrigger, string> = {
  availability: 'Availability',
  latency: 'Latency budget',
  ssl: 'Certificate',
};

export const incidentTriggerClass: Record<IncidentTrigger, string> = {
  availability:
    'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-700 dark:bg-rose-900/50 dark:text-rose-300',
  latency:
    'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-700 dark:bg-violet-900/50 dark:text-violet-300',
  ssl: 'border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-700 dark:bg-teal-900/50 dark:text-teal-300',
};

export const incidentEventLabel: Record<IncidentEventType, string> = {
  detected: 'Detected',
  notified: 'Notified',
  escalated: 'Escalated',
  acknowledged: 'Acknowledged',
  assigned: 'Assigned',
  commented: 'Comment',
  severity_changed: 'Severity changed',
  resolved: 'Resolved',
};

/** Dot colour on the timeline rail, keyed by what happened. */
export const incidentEventDotClass: Record<IncidentEventType, string> = {
  detected: 'bg-rose-500',
  notified: 'bg-sky-500',
  escalated: 'bg-orange-500',
  acknowledged: 'bg-amber-500',
  assigned: 'bg-violet-500',
  commented: 'bg-neutral-400',
  severity_changed: 'bg-fuchsia-500',
  resolved: 'bg-emerald-500',
};

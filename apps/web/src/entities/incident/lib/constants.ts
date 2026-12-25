import {
  Activity,
  CircleCheck,
  CircleDot,
  Gauge,
  Lock,
  SignalHigh,
  SignalLow,
  SignalMedium,
  UserCheck,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type {
  IncidentEventType,
  IncidentPhase,
  IncidentSeverity,
  IncidentStatus,
  IncidentTrigger,
} from '../model/types';

interface IncidentIndicatorMeta {
  label: string;
  icon: LucideIcon;
  dotClass: string;
  textClass: string;
}

/**
 * The single source of truth for how an incident's phase is pictured — dot,
 * text colour and icon. Loud only while nobody owns it.
 */
export const incidentPhaseMeta: Record<IncidentPhase, IncidentIndicatorMeta> = {
  unacknowledged: {
    label: 'Open',
    icon: CircleDot,
    dotClass: 'bg-destructive',
    textClass: 'text-destructive',
  },
  acknowledged: {
    label: 'Acknowledged',
    icon: UserCheck,
    dotClass: 'bg-amber-500',
    textClass: 'text-amber-700 dark:text-amber-400',
  },
  resolved: {
    label: 'Resolved',
    icon: CircleCheck,
    dotClass: 'bg-emerald-500',
    textClass: 'text-muted-foreground',
  },
};

/** How a severity is pictured in lists; only SEV-1 is coloured. */
export const incidentSeverityMeta: Record<IncidentSeverity, IncidentIndicatorMeta> = {
  sev1: {
    label: 'SEV-1',
    icon: SignalHigh,
    dotClass: 'bg-destructive',
    textClass: 'text-destructive',
  },
  sev2: {
    label: 'SEV-2',
    icon: SignalMedium,
    dotClass: 'bg-amber-500',
    textClass: 'text-foreground/80',
  },
  sev3: {
    label: 'SEV-3',
    icon: SignalLow,
    dotClass: 'bg-muted-foreground/40',
    textClass: 'text-muted-foreground',
  },
};

/** The glyph for what kind of failure opened the incident. Pair with `incidentTriggerLabel`. */
export const incidentTriggerIcon: Record<IncidentTrigger, LucideIcon> = {
  availability: Activity,
  latency: Gauge,
  ssl: Lock,
};

export const incidentStatusOptions: IncidentStatus[] = ['open', 'resolved'];

export const incidentStatusClass: Record<IncidentStatus, string> = {
  open: 'border-border bg-muted/60 text-muted-foreground',
  resolved: 'border-border bg-muted/60 text-muted-foreground',
};

export const incidentCauseClass: Record<string, string> = {
  down: 'border-border bg-muted/60 text-muted-foreground',
  degraded: 'border-border bg-muted/60 text-muted-foreground',
  timeout: 'border-border bg-muted/60 text-muted-foreground',
};

export const incidentSeverityOptions: IncidentSeverity[] = ['sev1', 'sev2', 'sev3'];

/** Rendered as SEV-1 rather than the wire value. */
export const incidentSeverityLabel: Record<IncidentSeverity, string> = {
  sev1: 'SEV-1',
  sev2: 'SEV-2',
  sev3: 'SEV-3',
};

export const incidentSeverityClass: Record<IncidentSeverity, string> = {
  sev1: 'border-border bg-muted/60 text-muted-foreground',
  sev2: 'border-border bg-muted/60 text-muted-foreground',
  sev3: 'border-border bg-muted/60 text-muted-foreground',
};

export const incidentTriggerOptions: IncidentTrigger[] = ['availability', 'latency', 'ssl'];

export const incidentTriggerLabel: Record<IncidentTrigger, string> = {
  availability: 'Availability',
  latency: 'Latency budget',
  ssl: 'Certificate',
};

export const incidentTriggerClass: Record<IncidentTrigger, string> = {
  availability: 'border-border bg-muted/60 text-muted-foreground',
  latency: 'border-border bg-muted/60 text-muted-foreground',
  ssl: 'border-border bg-muted/60 text-muted-foreground',
};

export const incidentEventLabel: Record<IncidentEventType, string> = {
  detected: 'Detected',
  notified: 'Notified',
  escalated: 'Escalated',
  acknowledged: 'Acknowledged',
  assigned: 'Assigned',
  commented: 'Comment',
  noted: 'Internal note',
  severity_changed: 'Severity changed',
  resolved: 'Resolved',
  external_issue_linked: 'Issue linked',
  external_issue_updated: 'Issue updated',
  external_issue_failed: 'Issue not created',
};

/** Dot colour on the timeline rail, keyed by what happened. */
export const incidentEventDotClass: Record<IncidentEventType, string> = {
  detected: 'bg-rose-500',
  notified: 'bg-sky-500',
  escalated: 'bg-orange-500',
  acknowledged: 'bg-amber-500',
  assigned: 'bg-violet-500',
  commented: 'bg-neutral-400',
  noted: 'bg-amber-400',
  severity_changed: 'bg-fuchsia-500',
  resolved: 'bg-emerald-500',
  external_issue_linked: 'bg-indigo-500',
  external_issue_updated: 'bg-indigo-400',
  external_issue_failed: 'bg-red-500',
};

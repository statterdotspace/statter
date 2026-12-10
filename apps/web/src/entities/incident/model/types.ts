import type { CheckStatus } from '@/entities/check';

export type IncidentStatus = 'open' | 'resolved';

/** How loud an incident is allowed to be — drives routing and escalation. */
export type IncidentSeverity = 'sev1' | 'sev2' | 'sev3';

/** What variant of failure opened the incident. */
export type IncidentTrigger = 'availability' | 'latency' | 'ssl';

export type IncidentEventType =
  | 'detected'
  | 'notified'
  | 'escalated'
  | 'acknowledged'
  | 'assigned'
  | 'commented'
  | 'noted'
  | 'severity_changed'
  | 'resolved'
  | 'external_issue_linked'
  | 'external_issue_updated'
  | 'external_issue_failed';

export interface IncidentMonitor {
  id: string;
  name: string;
  url: string;
}

export interface Incident {
  id: string;
  monitorId: string;
  workspaceId: string;
  status: IncidentStatus;
  cause: CheckStatus;
  trigger: IncidentTrigger;
  severity: IncidentSeverity;
  summary: string | null;
  startedAt: string;
  resolvedAt: string | null;
  acknowledgedAt: string | null;
  acknowledgedById: string | null;
  assigneeId: string | null;
  escalationTier: number;
  escalationNextAt: string | null;
  monitor: IncidentMonitor;
}

export interface IncidentEventActor {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  avatarUrl?: string | null;
}

/** One line of the timeline that doubles as the post-mortem. */
export interface IncidentEvent {
  id: string;
  incidentId: string;
  type: IncidentEventType;
  message: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  /** Null for events the system produced itself (detection, escalation). */
  actor: IncidentEventActor | null;
}

export interface IncidentListQuery {
  page?: number;
  perPage?: number;
  monitorId?: string;
  tagId?: string;
  status?: IncidentStatus;
  severity?: IncidentSeverity;
  /** `true` = still waiting on a human, `false` = someone has it. */
  acknowledged?: boolean;
  assigneeId?: string;
  search?: string;
  sortOrder?: 'ASC' | 'DESC';
}

export interface AssignIncidentPayload {
  /** `null` un-assigns. */
  assigneeId: string | null;
}

export interface CommentIncidentPayload {
  message: string;
}
export interface NoteIncidentPayload {
  message: string;
}

export interface UpdateIncidentSeverityPayload {
  severity: IncidentSeverity;
}

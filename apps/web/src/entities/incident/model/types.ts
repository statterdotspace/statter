import type { CheckStatus } from '@/entities/check';

export type IncidentStatus = 'open' | 'resolved';

export interface IncidentMonitor {
  id: string;
  name: string;
  url: string;
  projectId: string;
}

export interface Incident {
  id: string;
  monitorId: string;
  workspaceId: string;
  status: IncidentStatus;
  cause: CheckStatus;
  startedAt: string;
  resolvedAt: string | null;
  monitor: IncidentMonitor;
}

export interface IncidentListQuery {
  page?: number;
  perPage?: number;
  monitorId?: string;
  projectId?: string;
  status?: IncidentStatus;
  search?: string;
  sortOrder?: 'ASC' | 'DESC';
}

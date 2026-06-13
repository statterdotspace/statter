import type { CheckStatus } from '@/entities/check';
import type { MonitorRegion } from '@/entities/monitor';

export type IncidentStatus = Exclude<CheckStatus, 'up'>;

export interface IncidentMonitor {
  id: string;
  name: string;
  url: string;
  projectId: string;
}

export interface Incident {
  id: string;
  monitorId: string;
  checkedAt: string;
  status: CheckStatus;
  statusCode: number | null;
  latencyMs: number | null;
  region: MonitorRegion;
  responseSizeBytes: number | null;
  errorMessage: string | null;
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

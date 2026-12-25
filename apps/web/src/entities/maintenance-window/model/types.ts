import type { MonitorType } from '@/entities/monitor';
import type { UserProfileSummary } from '@/entities/user';

export type MaintenanceWindowsFilter = 'all' | 'active' | 'upcoming' | 'past';

export type MaintenanceWindowSortField = 'startsAt' | 'endsAt' | 'name' | 'createdAt';

export type MaintenanceRecurrence = 'once' | 'weekly' | 'monthly';

/** Where a window is right now, for display: before, inside or after it. */
export type MaintenanceWindowPhase = 'scheduled' | 'in_progress' | 'completed';

/** The scoped monitor's identity; only the list endpoint fills it. */
export interface MaintenanceWindowMonitor {
  id: string;
  name: string;
  type: MonitorType;
}

/** Public profile of whoever scheduled the window; only the list endpoint fills it. */
export type MaintenanceWindowCreator = UserProfileSummary;

export interface MaintenanceWindow {
  id: string;
  workspaceId: string;
  monitorId: string | null;
  monitor?: MaintenanceWindowMonitor | null;
  createdById: string | null;
  createdBy?: MaintenanceWindowCreator | null;
  name: string;
  description?: string | null;
  startsAt: string;
  endsAt: string | null;
  recurrence: MaintenanceRecurrence;
  recurrenceInterval: number;
  recurrenceWeekdays: number[] | null;
  recurrenceMonthDay: number | null;
  startTime: string | null;
  endTime: string | null;
  timezone: string | null;
  /** Announced on the workspace's status pages that list the affected monitors. */
  publishToStatusPages: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateMaintenanceWindowPayload {
  name: string;
  description?: string;
  monitorId?: string;
  recurrence: MaintenanceRecurrence;
  startsAt: string;
  endsAt?: string | null;
  recurrenceInterval?: number;
  recurrenceWeekdays?: number[];
  recurrenceMonthDay?: number;
  startTime?: string;
  endTime?: string;
  timezone?: string;
  publishToStatusPages?: boolean;
}

export type UpdateMaintenanceWindowPayload = Partial<CreateMaintenanceWindowPayload>;

export interface MaintenanceWindowsListQuery {
  page?: number;
  perPage?: number;
  monitorId?: string;
  filter?: MaintenanceWindowsFilter;
  startsFrom?: string;
  startsTo?: string;
  sortBy?: MaintenanceWindowSortField;
  sortOrder?: 'ASC' | 'DESC';
}

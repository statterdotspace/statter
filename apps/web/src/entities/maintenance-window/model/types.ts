export type MaintenanceWindowsFilter = 'all' | 'active' | 'upcoming' | 'past';

export type MaintenanceWindowSortField = 'startsAt' | 'endsAt' | 'name' | 'createdAt';

export type MaintenanceRecurrence = 'once' | 'weekly' | 'monthly';

export interface MaintenanceWindow {
  id: string;
  workspaceId: string;
  monitorId: string | null;
  createdById: string | null;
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

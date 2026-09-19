import { MaintenanceWindowOrm } from '@statter/database';

export const MAINTENANCE_WINDOW_SCHEDULED_EVENT = 'maintenance-window.scheduled';

/**
 * Emitted when an operator schedules a window they chose to publish. Status
 * pages listen for this to announce the window to subscribers in advance.
 */
export interface MaintenanceWindowScheduledEvent {
  workspaceId: string;
  window: MaintenanceWindowOrm;
}

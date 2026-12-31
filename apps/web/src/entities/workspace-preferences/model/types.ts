export type ListViewMode = 'cards' | 'rows';

/** Toggleable columns/fields a monitor row or card can show. */
export type MonitorDisplayProperty =
  | 'icon'
  | 'title'
  | 'url'
  | 'type'
  | 'region'
  | 'status'
  | 'tags'
  | 'createdAt'
  | 'user'
  | 'analytics';

/** Toggleable columns/fields an incident row or card can show. */
export type IncidentDisplayProperty =
  | 'icon'
  | 'title'
  | 'summary'
  | 'status'
  | 'severity'
  | 'trigger'
  | 'regions'
  | 'startedAt'
  | 'duration'
  | 'owner';

/** Toggleable columns/fields a maintenance window row or card can show. */
export type MaintenanceDisplayProperty =
  | 'icon'
  | 'title'
  | 'description'
  | 'status'
  | 'schedule'
  | 'recurrence'
  | 'scope'
  | 'statusPages'
  | 'createdAt'
  | 'user';

/** Toggleable columns/fields a workspace member row or card can show. */
export type MemberDisplayProperty = 'icon' | 'title' | 'role' | 'status';

export interface ListDisplayPreferences {
  sortBy: string;
  sortOrder: 'ASC' | 'DESC';
  viewMode: ListViewMode;
  displayProperties: string[];
}

/** A member's saved UI preferences for the current workspace. */
export interface WorkspacePreferences {
  monitorsDisplay?: ListDisplayPreferences;
  incidentsDisplay?: ListDisplayPreferences;
  maintenanceDisplay?: ListDisplayPreferences;
  membersDisplay?: ListDisplayPreferences;
}

/** The per-list Display slices a member can save. */
export type ListDisplayKey = keyof WorkspacePreferences;

export type UpdateWorkspacePreferencesPayload = WorkspacePreferences;

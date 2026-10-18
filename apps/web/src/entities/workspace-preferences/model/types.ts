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

export interface ListDisplayPreferences {
  sortBy: string;
  sortOrder: 'ASC' | 'DESC';
  viewMode: ListViewMode;
  displayProperties: string[];
}

/** A member's saved UI preferences for the current workspace. */
export interface WorkspacePreferences {
  monitorsDisplay?: ListDisplayPreferences;
}

export interface UpdateWorkspacePreferencesPayload {
  monitorsDisplay?: ListDisplayPreferences;
}

import type {
  IncidentDisplayProperty,
  ListDisplayPreferences,
  MaintenanceDisplayProperty,
  MemberDisplayProperty,
  MonitorDisplayProperty,
} from './types';

interface DisplayPropertyOption<T extends string> {
  value: T;
  label: string;
  /** Fixed to the row/card and never offered as a toggle (the identity column). */
  locked?: boolean;
}

/**
 * Canonical order of monitor columns. The table and cards render in this order;
 * a preference's `displayProperties` array only decides which are on, not where.
 */
export const MONITOR_DISPLAY_PROPERTIES: readonly DisplayPropertyOption<MonitorDisplayProperty>[] =
  [
    { value: 'icon', label: 'Icon' },
    { value: 'title', label: 'Name', locked: true },
    { value: 'url', label: 'URL' },
    { value: 'type', label: 'Type' },
    { value: 'region', label: 'Region' },
    { value: 'status', label: 'Status' },
    { value: 'tags', label: 'Tags' },
    { value: 'createdAt', label: 'Created date' },
    { value: 'user', label: 'Creator' },
    { value: 'analytics', label: 'Analytics' },
  ];

export const DEFAULT_MONITORS_DISPLAY: ListDisplayPreferences = {
  sortBy: 'createdAt',
  sortOrder: 'DESC',
  viewMode: 'cards',
  displayProperties: ['icon', 'title', 'url', 'status', 'tags', 'analytics', 'createdAt', 'user'],
};

/** Canonical order of incident columns; see `MONITOR_DISPLAY_PROPERTIES`. */
export const INCIDENT_DISPLAY_PROPERTIES: readonly DisplayPropertyOption<IncidentDisplayProperty>[] =
  [
    { value: 'icon', label: 'Icon' },
    { value: 'title', label: 'Monitor', locked: true },
    { value: 'summary', label: 'Summary' },
    { value: 'status', label: 'Status' },
    { value: 'severity', label: 'Severity' },
    { value: 'trigger', label: 'Trigger' },
    { value: 'regions', label: 'Regions' },
    { value: 'startedAt', label: 'Started' },
    { value: 'duration', label: 'Duration' },
    { value: 'owner', label: 'Owner' },
  ];

export const DEFAULT_INCIDENTS_DISPLAY: ListDisplayPreferences = {
  sortBy: 'startedAt',
  sortOrder: 'DESC',
  viewMode: 'cards',
  displayProperties: [
    'icon',
    'title',
    'summary',
    'status',
    'severity',
    'regions',
    'startedAt',
    'duration',
    'owner',
  ],
};

/** Canonical order of maintenance window columns; see `MONITOR_DISPLAY_PROPERTIES`. */
export const MAINTENANCE_DISPLAY_PROPERTIES: readonly DisplayPropertyOption<MaintenanceDisplayProperty>[] =
  [
    { value: 'icon', label: 'Icon' },
    { value: 'title', label: 'Name', locked: true },
    { value: 'description', label: 'Description' },
    { value: 'status', label: 'Status' },
    { value: 'schedule', label: 'Schedule' },
    { value: 'recurrence', label: 'Recurrence' },
    { value: 'scope', label: 'Monitors' },
    { value: 'statusPages', label: 'Status pages' },
    { value: 'createdAt', label: 'Created date' },
    { value: 'user', label: 'Creator' },
  ];

export const DEFAULT_MAINTENANCE_DISPLAY: ListDisplayPreferences = {
  sortBy: 'startsAt',
  sortOrder: 'DESC',
  viewMode: 'cards',
  displayProperties: [
    'icon',
    'title',
    'description',
    'status',
    'schedule',
    'recurrence',
    'scope',
    'statusPages',
    'user',
  ],
};

/** Canonical order of workspace member columns; see `MONITOR_DISPLAY_PROPERTIES`. */
export const MEMBERS_DISPLAY_PROPERTIES: readonly DisplayPropertyOption<MemberDisplayProperty>[] = [
  { value: 'icon', label: 'Icon' },
  { value: 'title', label: 'Email', locked: true },
  { value: 'role', label: 'Role' },
  { value: 'status', label: 'Status' },
];

/** The members list has no sort control: the API always returns newest first. */
export const DEFAULT_MEMBERS_DISPLAY: ListDisplayPreferences = {
  sortBy: 'createdAt',
  sortOrder: 'DESC',
  viewMode: 'rows',
  displayProperties: ['icon', 'title', 'role', 'status'],
};

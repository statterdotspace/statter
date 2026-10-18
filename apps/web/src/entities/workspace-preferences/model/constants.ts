import type { ListDisplayPreferences, MonitorDisplayProperty } from './types';

interface DisplayPropertyOption {
  value: MonitorDisplayProperty;
  label: string;
  /** Fixed to the row/card and never offered as a toggle (the identity column). */
  locked?: boolean;
}

/**
 * Canonical order of monitor columns. The table and cards render in this order;
 * a preference's `displayProperties` array only decides which are on, not where.
 */
export const MONITOR_DISPLAY_PROPERTIES: readonly DisplayPropertyOption[] = [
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

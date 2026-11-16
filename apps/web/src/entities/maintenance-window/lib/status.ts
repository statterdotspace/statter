import { formatInTimezone, parseInTimezone } from '@/shared/lib/date';
import type { MaintenanceWindow } from '../model/types';

export type MaintenanceWindowStatus = 'active' | 'upcoming' | 'past';

export const getMaintenanceWindowStatus = (
  window: Pick<MaintenanceWindow, 'startsAt' | 'endsAt' | 'recurrence'>
): MaintenanceWindowStatus => {
  const now = Date.now();
  const start = new Date(window.startsAt).getTime();

  // Recurring rules have no single end; they're "upcoming" until the anchor
  // passes, then "active" for as long as they keep repeating (until the optional
  // `endsAt` bound, if any).
  if (window.recurrence && window.recurrence !== 'once') {
    const until = window.endsAt ? new Date(window.endsAt).getTime() : null;
    if (start > now) return 'upcoming';
    if (until != null && until < now) return 'past';
    return 'active';
  }

  const end = window.endsAt ? new Date(window.endsAt).getTime() : start;
  if (end < now) return 'past';
  if (start > now) return 'upcoming';
  return 'active';
};

export const maintenanceWindowFilterOptions = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'past', label: 'Past' },
] as const;

/**
 * Convert an instant to the wall-clock value `<input type="datetime-local">`
 * expects, as read in the given zone (the user's display timezone).
 */
export const isoToLocalInput = (iso: string, timezone?: string | null): string =>
  formatInTimezone(iso, 'dateTimeInput', timezone, '');

/** Read a `datetime-local` value as wall-clock time in `timezone` → UTC ISO. */
export const localInputToIso = (localValue: string, timezone?: string | null): string =>
  parseInTimezone(localValue, timezone)?.toISOString() ?? '';

import { isMaintenanceWindowActiveAt } from '@statter/utils';
import { formatInTimezone, parseInTimezone } from '@/shared/lib/date';
import type { MaintenanceWindow, MaintenanceWindowPhase } from '../model/types';

/**
 * Before, inside or after the window at `at`. A recurring rule is "in progress"
 * only during an occurrence and "scheduled" between them, until its optional
 * `endsAt` bound passes.
 */
export const getMaintenanceWindowPhase = (
  window: Pick<
    MaintenanceWindow,
    | 'startsAt'
    | 'endsAt'
    | 'recurrence'
    | 'recurrenceInterval'
    | 'recurrenceWeekdays'
    | 'recurrenceMonthDay'
    | 'startTime'
    | 'endTime'
    | 'timezone'
  >,
  at: Date = new Date()
): MaintenanceWindowPhase => {
  const now = at.getTime();
  const start = new Date(window.startsAt).getTime();

  if (window.recurrence !== 'once') {
    if (window.endsAt && new Date(window.endsAt).getTime() < now) return 'completed';
    const active = isMaintenanceWindowActiveAt(
      {
        ...window,
        startsAt: new Date(window.startsAt),
        endsAt: window.endsAt ? new Date(window.endsAt) : null,
      },
      at
    );
    return active ? 'in_progress' : 'scheduled';
  }

  const end = window.endsAt ? new Date(window.endsAt).getTime() : start;
  if (end < now) return 'completed';
  if (start > now) return 'scheduled';
  return 'in_progress';
};

export const maintenanceWindowFilterOptions = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'In progress' },
  { value: 'upcoming', label: 'Scheduled' },
  { value: 'past', label: 'Completed' },
] as const;

export type MaintenanceWindowDatePreset =
  | 'any'
  | 'today'
  | 'next_7d'
  | 'next_30d'
  | 'last_7d'
  | 'last_30d';

export const maintenanceWindowDateOptions: Record<MaintenanceWindowDatePreset, string> = {
  any: 'Any time',
  today: 'Today',
  next_7d: 'Next 7 days',
  next_30d: 'Next 30 days',
  last_7d: 'Last 7 days',
  last_30d: 'Last 30 days',
};

const DAY_MS = 24 * 60 * 60 * 1000;

export const maintenanceWindowDateRange = (
  preset: MaintenanceWindowDatePreset,
  now: Date = new Date()
): { startsFrom?: string; startsTo?: string } => {
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const endOfToday = new Date(startOfToday.getTime() + DAY_MS - 1);

  switch (preset) {
    case 'today':
      return { startsFrom: startOfToday.toISOString(), startsTo: endOfToday.toISOString() };
    case 'next_7d':
      return {
        startsFrom: now.toISOString(),
        startsTo: new Date(now.getTime() + 7 * DAY_MS).toISOString(),
      };
    case 'next_30d':
      return {
        startsFrom: now.toISOString(),
        startsTo: new Date(now.getTime() + 30 * DAY_MS).toISOString(),
      };
    case 'last_7d':
      return {
        startsFrom: new Date(now.getTime() - 7 * DAY_MS).toISOString(),
        startsTo: now.toISOString(),
      };
    case 'last_30d':
      return {
        startsFrom: new Date(now.getTime() - 30 * DAY_MS).toISOString(),
        startsTo: now.toISOString(),
      };
    default:
      return {};
  }
};

/**
 * Convert an instant to the wall-clock value `<input type="datetime-local">`
 * expects, as read in the given zone (the user's display timezone).
 */
export const isoToLocalInput = (iso: string, timezone?: string | null): string =>
  formatInTimezone(iso, 'dateTimeInput', timezone, '');

/** Read a `datetime-local` value as wall-clock time in `timezone` → UTC ISO. */
export const localInputToIso = (localValue: string, timezone?: string | null): string =>
  parseInTimezone(localValue, timezone)?.toISOString() ?? '';

/**
 * Pure, timezone-aware evaluation of maintenance-window recurrence rules.
 *
 * Shared by the API suppression listeners (via the service) so a recurring
 * window ("every Monday 02:00–04:00") correctly suppresses incidents/alerts on
 * every matching occurrence, not just a single absolute interval.
 */

export type MaintenanceRecurrence = 'once' | 'weekly' | 'monthly';

export interface MaintenanceWindowRule {
  recurrence: MaintenanceRecurrence;
  recurrenceInterval: number;
  recurrenceWeekdays: number[] | null;
  recurrenceMonthDay: number | null;
  startTime: string | null; // 'HH:mm', local to `timezone`
  endTime: string | null; // 'HH:mm', local to `timezone`
  timezone: string | null; // IANA, e.g. 'Europe/Kyiv'
  startsAt: Date; // anchor / absolute start
  endsAt: Date | null; // absolute end (once) or "until" bound (recurring, null = forever)
}

interface LocalParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  weekday: number; // 0 (Sun) - 6 (Sat)
  minutes: number; // minutes since local midnight
}

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const parseHhMm = (value: string | null): number | null => {
  if (!value) return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
};

/** Break a UTC instant into calendar parts as observed in `timeZone`. */
const getLocalParts = (at: Date, timeZone: string): LocalParts => {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts: Record<string, string> = {};
  for (const part of formatter.formatToParts(at)) {
    if (part.type !== 'literal') parts[part.type] = part.value;
  }

  // Intl can emit '24' for midnight under hour12:false — normalise to 0.
  const hour = Number(parts['hour']) % 24;

  return {
    year: Number(parts['year']),
    month: Number(parts['month']),
    day: Number(parts['day']),
    weekday: WEEKDAY_INDEX[parts['weekday'] ?? 'Sun'] ?? 0,
    minutes: hour * 60 + Number(parts['minute']),
  };
};

/** Day index of a local calendar date, ignoring timezone offsets (for week math). */
const localDayIndex = (parts: LocalParts): number =>
  Math.floor(Date.UTC(parts.year, parts.month - 1, parts.day) / 86_400_000);

/**
 * Returns true if the maintenance window is active at instant `at`.
 * For `once` this is a plain interval check; for recurring rules it evaluates
 * the weekday/day-of-month, interval and time-of-day in the window's timezone.
 */
export const isMaintenanceWindowActiveAt = (rule: MaintenanceWindowRule, at: Date): boolean => {
  const atMs = at.getTime();

  if (rule.recurrence === 'once') {
    if (atMs < rule.startsAt.getTime()) return false;
    if (rule.endsAt && atMs > rule.endsAt.getTime()) return false;
    return true;
  }

  // Recurring: must be within the [startsAt, endsAt?] validity bounds.
  if (atMs < rule.startsAt.getTime()) return false;
  if (rule.endsAt && atMs > rule.endsAt.getTime()) return false;

  const timezone = rule.timezone ?? 'UTC';
  const startMin = parseHhMm(rule.startTime);
  const endMin = parseHhMm(rule.endTime);
  if (startMin === null || endMin === null || endMin <= startMin) return false;

  const nowParts = getLocalParts(at, timezone);

  // Time-of-day window: [startMin, endMin).
  if (nowParts.minutes < startMin || nowParts.minutes >= endMin) return false;

  const anchorParts = getLocalParts(rule.startsAt, timezone);
  const interval = Math.max(1, rule.recurrenceInterval || 1);

  if (rule.recurrence === 'weekly') {
    const weekdays = rule.recurrenceWeekdays ?? [];
    if (!weekdays.includes(nowParts.weekday)) return false;

    // Group calendar dates into 7-day buckets and count buckets from the anchor.
    const weekOf = (parts: LocalParts) => Math.floor(localDayIndex(parts) / 7);
    const weeksSinceAnchor = weekOf(nowParts) - weekOf(anchorParts);
    return weeksSinceAnchor >= 0 && weeksSinceAnchor % interval === 0;
  }

  if (rule.recurrence === 'monthly') {
    if (rule.recurrenceMonthDay == null || nowParts.day !== rule.recurrenceMonthDay) return false;
    const monthsSinceAnchor =
      (nowParts.year - anchorParts.year) * 12 + (nowParts.month - anchorParts.month);
    return monthsSinceAnchor >= 0 && monthsSinceAnchor % interval === 0;
  }

  return false;
};

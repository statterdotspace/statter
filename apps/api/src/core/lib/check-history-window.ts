import { startOfDay, subDays } from 'date-fns';
import { IN_UTC, toInstant } from './utc';

/** Ranges up to 48 hours use raw checks and hourly buckets. */
export const SUB_DAY_RANGE_MS = 2 * 24 * 60 * 60 * 1000;

export const isSubDayRange = (from: Date, to: Date): boolean =>
  to.getTime() - from.getTime() <= SUB_DAY_RANGE_MS;

export const checkHistorySource = (from: Date, to: Date): 'raw' | 'hybrid' =>
  isSubDayRange(from, to) ? 'raw' : 'hybrid';

/** Widens `from` to its UTC midnight: an aggregated day is all-or-nothing. */
export const alignRangeToUtcDays = <T extends { from: Date; to: Date }>(range: T): T => {
  if (isSubDayRange(range.from, range.to)) return range;

  return { ...range, from: toInstant(startOfDay(range.from, IN_UTC)) };
};

export const UPTIME_WINDOW_DAYS = 30;

/** As `[from, to]` ISO strings — the bar and the list must ask alike. */
export const uptimeWindowParams = (now: Date = new Date()): [string, string] => {
  const aligned = alignRangeToUtcDays({
    from: toInstant(subDays(now, UPTIME_WINDOW_DAYS, IN_UTC)),
    to: now,
  });

  return [aligned.from.toISOString(), aligned.to.toISOString()];
};

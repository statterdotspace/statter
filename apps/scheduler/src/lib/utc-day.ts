import { tz } from '@date-fns/tz';
import { addDays, format, parse, startOfDay } from 'date-fns';

/**
 * UTC calendar-day arithmetic. Day buckets are UTC days everywhere in the
 * product, so the zone is pinned here instead of inheriting the server's.
 */
export const UTC_TIMEZONE = 'UTC';

/** `date-fns` v4 context: do the arithmetic and the formatting in UTC. */
const IN_UTC = { in: tz(UTC_TIMEZONE) } as const;

/** `TZDate.toISOString()` renders `+00:00`, not `Z`, and these go into SQL. */
const toInstant = (value: Date): Date => new Date(value.getTime());

/** `YYYY-MM-DD` for the UTC day the instant falls in. */
export const toUtcDayString = (value: Date): string => format(value, 'yyyy-MM-dd', IN_UTC);

/** Midnight UTC at the start of the day the instant falls in. */
export const startOfUtcDay = (value: Date): Date => toInstant(startOfDay(value, IN_UTC));

/** Midnight UTC `days` days away from the given day start (negative goes back). */
export const addUtcDays = (value: Date, days: number): Date =>
  toInstant(addDays(startOfUtcDay(value), days, IN_UTC));

/** Parses a `YYYY-MM-DD` day into midnight UTC. */
export const parseUtcDay = (day: string): Date =>
  toInstant(parse(day, 'yyyy-MM-dd', new Date(), IN_UTC));

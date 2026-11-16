import { tz, TZDate } from '@date-fns/tz';
import { format, isValid, parse } from 'date-fns';

/** The zone every timestamp is stored in — the safe fallback everywhere. */
export const UTC_TIMEZONE = 'UTC';

/** What the app is willing to format: an ISO string, an epoch or a `Date`. */
export type DateLike = Date | string | number;

/**
 * Every pattern the UI renders, in one place. `date-fns` tokens, so they stay
 * stable across locales instead of drifting with the browser's `Intl` data.
 */
export const DATE_PATTERNS = {
  /** `16 Nov 2026` */
  date: 'd MMM yyyy',
  /** `16 Nov 2026, 22:30` */
  dateTime: 'd MMM yyyy, HH:mm',
  /** `16 Nov 2026, 22:30:05` */
  dateTimeSeconds: 'd MMM yyyy, HH:mm:ss',
  /** `22:30` */
  time: 'HH:mm',
  /** `22:30:05` */
  timeSeconds: 'HH:mm:ss',
  /** `Nov 16` — chart axes and compact tooltips */
  monthDay: 'MMM d',
  /** `Nov 16, 22:30` */
  monthDayTime: 'MMM d, HH:mm',
  /** `16 Nov, 22:30` */
  dayMonthTime: 'dd MMM, HH:mm',
  /** `16/11/2026` */
  numericDate: 'dd/MM/yyyy',
  /** `16 November 2026` */
  longDate: 'd MMMM yyyy',
  /** `Nov 16, 2026` */
  mediumDate: 'MMM d, yyyy',
  /** `2026-11-16T22:30` — the value `<input type="datetime-local">` wants */
  dateTimeInput: "yyyy-MM-dd'T'HH:mm",
  /** `2026-11-16` — the value `<input type="date">` wants */
  dateInput: 'yyyy-MM-dd',
} as const;

export type DatePatternKey = keyof typeof DATE_PATTERNS;

/** A catalogue key, or any raw `date-fns` pattern. */
export type DatePattern = DatePatternKey | string;

const resolvePattern = (pattern: DatePattern): string =>
  (DATE_PATTERNS as Record<string, string>)[pattern] ?? pattern;

/** What the browser thinks we are in — the fallback when the user has no zone. */
export const browserTimezone = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || UTC_TIMEZONE;
  } catch {
    return UTC_TIMEZONE;
  }
};

/** A zone `Intl` (and therefore `date-fns`) can actually resolve. */
export const isValidTimezone = (value: string | null | undefined): value is string => {
  if (!value) return false;

  try {
    new Intl.DateTimeFormat(undefined, { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

/**
 * Formatting must never throw on a stale or hand-edited zone, so an unknown
 * one quietly degrades to the browser's.
 */
export const resolveTimezone = (timezone?: string | null): string =>
  isValidTimezone(timezone) ? timezone : browserTimezone();

const toDate = (value: DateLike): Date | null => {
  const date = value instanceof Date ? value : new Date(value);
  return isValid(date) ? date : null;
};

/** Every IANA zone this browser knows, for the timezone picker. */
export const listTimezones = (): string[] => {
  try {
    const supported = Intl.supportedValuesOf?.('timeZone');
    if (supported?.length) return [...supported];
  } catch {
    /* fall through to the minimal list */
  }

  return [UTC_TIMEZONE, browserTimezone()].filter(
    (zone, index, zones) => zones.indexOf(zone) === index
  );
};

/** `Europe/Kyiv` → `GMT+02:00` at the given instant. */
export const timezoneOffsetLabel = (timezone: string, at: DateLike = new Date()): string => {
  const date = toDate(at) ?? new Date();

  try {
    return (
      new Intl.DateTimeFormat('en-US', { timeZone: timezone, timeZoneName: 'longOffset' })
        .formatToParts(date)
        .find((part) => part.type === 'timeZoneName')?.value ?? ''
    );
  } catch {
    return '';
  }
};

/**
 * The single formatting primitive: render an instant in an explicit zone.
 * Anything unparseable renders as the fallback instead of `Invalid Date`.
 */
export const formatInTimezone = (
  value: DateLike | null | undefined,
  pattern: DatePattern,
  timezone?: string | null,
  fallback = '—'
): string => {
  if (value === null || value === undefined || value === '') return fallback;

  const date = toDate(value);
  if (!date) return fallback;

  return format(date, resolvePattern(pattern), { in: tz(resolveTimezone(timezone)) });
};

/**
 * Read a wall-clock string (what a `datetime-local` input holds) as an instant
 * in the given zone — the inverse of formatting with `dateTimeInput`.
 */
export const parseInTimezone = (
  localValue: string,
  timezone?: string | null,
  pattern: DatePattern = 'dateTimeInput'
): Date | null => {
  if (!localValue) return null;

  const reference = new TZDate(Date.now(), resolveTimezone(timezone));
  const parsed = parse(localValue, resolvePattern(pattern), reference);

  return isValid(parsed) ? new Date(parsed.getTime()) : null;
};

/** Midnight of the current day, as seen in the given zone. */
export const startOfDayInTimezone = (timezone?: string | null, at: DateLike = new Date()): Date => {
  const resolved = resolveTimezone(timezone);
  const date = toDate(at) ?? new Date();
  const dayStart = parse(
    format(date, DATE_PATTERNS.dateInput, { in: tz(resolved) }),
    DATE_PATTERNS.dateInput,
    new TZDate(date.getTime(), resolved)
  );

  return new Date(dayStart.getTime());
};

export interface DateFormatter {
  /** The zone this formatter renders in. */
  timezone: string;
  /** `16 Nov 2026` */
  date: (value: DateLike | null | undefined, fallback?: string) => string;
  /** `16 Nov 2026, 22:30` */
  dateTime: (value: DateLike | null | undefined, fallback?: string) => string;
  /** `16 Nov 2026, 22:30:05` */
  dateTimeSeconds: (value: DateLike | null | undefined, fallback?: string) => string;
  /** `22:30` */
  time: (value: DateLike | null | undefined, fallback?: string) => string;
  /** `22:30:05` */
  timeSeconds: (value: DateLike | null | undefined, fallback?: string) => string;
  /** `Nov 16` */
  monthDay: (value: DateLike | null | undefined, fallback?: string) => string;
  /** `Nov 16, 22:30` */
  monthDayTime: (value: DateLike | null | undefined, fallback?: string) => string;
  /** `16/11/2026` */
  numericDate: (value: DateLike | null | undefined, fallback?: string) => string;
  /** `16 November 2026` */
  longDate: (value: DateLike | null | undefined, fallback?: string) => string;
  /** `Nov 16, 2026` */
  mediumDate: (value: DateLike | null | undefined, fallback?: string) => string;
  /** Any catalogue key or raw `date-fns` pattern. */
  pattern: (
    value: DateLike | null | undefined,
    pattern: DatePattern,
    fallback?: string
  ) => string;
  /** An instant → the wall-clock value a `datetime-local` input expects. */
  toDateTimeInput: (value: DateLike | null | undefined) => string;
  /** A `datetime-local` value → a UTC ISO string for the API. */
  fromDateTimeInput: (localValue: string) => string;
  /** Midnight today, in this zone. */
  startOfToday: () => Date;
}

/**
 * Bind every helper to one zone, so call sites format dates without passing the
 * timezone around by hand.
 */
export const createDateFormatter = (timezone?: string | null): DateFormatter => {
  const resolved = resolveTimezone(timezone);
  const at =
    (key: DatePatternKey) =>
    (value: DateLike | null | undefined, fallback = '—'): string =>
      formatInTimezone(value, key, resolved, fallback);

  return {
    timezone: resolved,
    date: at('date'),
    dateTime: at('dateTime'),
    dateTimeSeconds: at('dateTimeSeconds'),
    time: at('time'),
    timeSeconds: at('timeSeconds'),
    monthDay: at('monthDay'),
    monthDayTime: at('monthDayTime'),
    numericDate: at('numericDate'),
    longDate: at('longDate'),
    mediumDate: at('mediumDate'),
    pattern: (value, pattern, fallback = '—') =>
      formatInTimezone(value, pattern, resolved, fallback),
    toDateTimeInput: (value) => formatInTimezone(value, 'dateTimeInput', resolved, ''),
    fromDateTimeInput: (localValue) => parseInTimezone(localValue, resolved)?.toISOString() ?? '',
    startOfToday: () => startOfDayInTimezone(resolved),
  };
};

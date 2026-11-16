import { tz } from '@date-fns/tz';
import { format, isValid } from 'date-fns';

/** The zone every timestamp is stored in — the safe fallback everywhere. */
export const UTC_TIMEZONE = 'UTC';

/** Patterns a public status page renders. */
export const DATE_PATTERNS = {
  /** `16 Nov 2026` */
  date: 'd MMM yyyy',
  /** `16 Nov 2026, 22:30` */
  dateTime: 'd MMM yyyy, HH:mm',
  /** `2026-11-16` */
  dateInput: 'yyyy-MM-dd',
} as const;

export type DatePattern = keyof typeof DATE_PATTERNS | string;

const resolvePattern = (pattern: DatePattern): string =>
  (DATE_PATTERNS as Record<string, string>)[pattern] ?? pattern;

const browserTimezone = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || UTC_TIMEZONE;
  } catch {
    return UTC_TIMEZONE;
  }
};

/**
 * A status page carries its own zone, which an operator can mistype — fall
 * back to the visitor's own zone instead of throwing on render.
 */
export const resolveTimezone = (timezone?: string | null): string => {
  if (!timezone) return browserTimezone();

  try {
    new Intl.DateTimeFormat(undefined, { timeZone: timezone });
    return timezone;
  } catch {
    return browserTimezone();
  }
};

/** Render an instant in the page's configured zone. */
export const formatInTimezone = (
  value: Date | string | number | null | undefined,
  pattern: DatePattern,
  timezone?: string | null,
  fallback = '—'
): string => {
  if (value === null || value === undefined || value === '') return fallback;

  const date = value instanceof Date ? value : new Date(value);
  if (!isValid(date)) return fallback;

  return format(date, resolvePattern(pattern), { in: tz(resolveTimezone(timezone)) });
};

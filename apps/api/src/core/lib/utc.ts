import { tz } from '@date-fns/tz';

export const UTC_TIMEZONE = 'UTC';

export const IN_UTC = { in: tz(UTC_TIMEZONE) } as const;

/** `TZDate.toISOString()` renders `+00:00`, not `Z`, and these go into SQL. */
export const toInstant = (value: Date): Date => new Date(value.getTime());

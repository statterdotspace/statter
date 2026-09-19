import { IncidentSeverity, INCIDENT_SEVERITY_ORDER, QuietHours } from '@statter/database';

/** Minutes since local midnight for an `HH:mm` string. */
const toMinutes = (value: string): number => {
  const [hours, minutes] = value.split(':').map(Number);
  return (hours || 0) * 60 + (minutes || 0);
};

/** Wall-clock minutes since midnight in the given IANA timezone. */
const localMinutes = (at: Date, timezone: string): number => {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  return toMinutes(formatter.format(at));
};

/** Is `at` inside the window? Windows may wrap past midnight (22:00 → 08:00). */
export const isWithinQuietHours = (quietHours: QuietHours, at: Date): boolean => {
  let now: number;
  try {
    now = localMinutes(at, quietHours.timezone || 'UTC');
  } catch {
    // An unknown timezone must not silently swallow alerts.
    return false;
  }

  const start = toMinutes(quietHours.start);
  const end = toMinutes(quietHours.end);

  return start <= end ? now >= start && now < end : now >= start || now < end;
};

const severityRank = (severity: IncidentSeverity): number =>
  INCIDENT_SEVERITY_ORDER.indexOf(severity);

/**
 * Should this destination stay silent right now?
 *
 * A SEV-3 can respect someone's night while a SEV-1 always rings through —
 * anything at or above `minSeverity` is delivered regardless of the window.
 */
export const isSilencedByQuietHours = (
  quietHours: QuietHours | null | undefined,
  severity: IncidentSeverity,
  at: Date
): boolean => {
  if (!quietHours?.enabled) return false;
  if (severityRank(severity) >= severityRank(quietHours.minSeverity)) return false;

  return isWithinQuietHours(quietHours, at);
};

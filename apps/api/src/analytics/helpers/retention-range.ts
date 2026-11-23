import { subDays } from 'date-fns';
import { IN_UTC, toInstant } from '../../core/lib/utc';

export interface ClampedRange {
  from: Date;
  to: Date;
  historyDays: number;
  clamped: boolean;
}

/**
 * Clamps a range to the history the plan retains - the data past it is deleted.
 */
export const clampRangeToHistory = (
  range: { from: Date; to: Date },
  historyDays: number,
  now: Date = new Date()
): ClampedRange => {
  const earliest = toInstant(subDays(now, historyDays, IN_UTC));
  const clamped = range.from.getTime() < earliest.getTime();
  const from = clamped ? earliest : range.from;

  return {
    from: from.getTime() > range.to.getTime() ? range.to : from,
    to: range.to,
    historyDays,
    clamped,
  };
};

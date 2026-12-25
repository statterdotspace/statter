import type { OnCallSchedule } from '../model/types';

const MS_IN_HOUR = 60 * 60 * 1000;
const MS_IN_DAY = 24 * MS_IN_HOUR;

type ShiftSource = Pick<OnCallSchedule, 'variant' | 'startsAt'> & { participantCount: number };

/** How long one person holds the pager — the same lengths the API rotates by. */
export const onCallShiftLengthMs = ({ variant, participantCount }: ShiftSource): number => {
  switch (variant) {
    case 'daily':
      return MS_IN_DAY;
    case 'follow_the_sun':
      return Math.max(MS_IN_HOUR, MS_IN_DAY / Math.max(1, participantCount));
    case 'weekly':
    default:
      return 7 * MS_IN_DAY;
  }
};

export interface OnCallShift {
  /** Position in the participant list. */
  participantIndex: number;
  startsAt: Date;
  endsAt: Date;
}

/**
 * The next `count` shifts from `at`, counted from the anchor exactly as the API
 * does (`notifications/helpers/get-on-call.ts`). Overrides are not applied —
 * this explains the rotation itself, not one specific day.
 */
export const upcomingOnCallShifts = (
  source: ShiftSource,
  at: Date,
  count: number
): OnCallShift[] => {
  const anchor = new Date(source.startsAt).getTime();
  if (source.participantCount === 0 || Number.isNaN(anchor)) return [];

  const length = onCallShiftLengthMs(source);
  const first = Math.max(0, Math.floor((at.getTime() - anchor) / length));

  return Array.from({ length: count }, (_, offset) => {
    const index = first + offset;
    return {
      participantIndex: index % source.participantCount,
      startsAt: new Date(anchor + index * length),
      endsAt: new Date(anchor + (index + 1) * length),
    };
  });
};

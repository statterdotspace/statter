import { OnCallParticipant, OnCallRotationVariant, OnCallScheduleOrm } from '@statter/database';

const MS_IN_HOUR = 60 * 60 * 1000;
const MS_IN_DAY = 24 * MS_IN_HOUR;

/**
 * Who is carrying the pager at `at`.
 *
 * Overrides win outright — that is the whole point of a holiday swap. Failing
 * that, the rotation is a straight modulo over elapsed shifts, counted from
 * the schedule's anchor instant.
 */
export const getOnCallParticipant = (
  schedule: OnCallScheduleOrm,
  at: Date
): OnCallParticipant | null => {
  if (!schedule.enabled) return null;

  const participants = schedule.participants ?? [];
  if (participants.length === 0) return null;

  const override = (schedule.overrides ?? []).find((candidate) => {
    const from = new Date(candidate.from).getTime();
    const to = new Date(candidate.to).getTime();
    return at.getTime() >= from && at.getTime() < to;
  });

  if (override) {
    // An override may name someone who isn't in the regular rotation.
    return (
      participants.find((participant) => participant.userId === override.userId) ?? {
        userId: override.userId,
      }
    );
  }

  const elapsedMs = at.getTime() - new Date(schedule.startsAt).getTime();
  if (elapsedMs < 0) return participants[0];

  const shiftIndex = Math.floor(elapsedMs / shiftLengthMs(schedule, participants.length));
  return participants[
    ((shiftIndex % participants.length) + participants.length) % participants.length
  ];
};

/**
 * How long one person holds the pager. Follow-the-sun splits a single day
 * between everyone, so a distributed team hands over instead of waking up.
 */
const shiftLengthMs = (schedule: OnCallScheduleOrm, participantCount: number): number => {
  switch (schedule.variant) {
    case OnCallRotationVariant.DAILY:
      return MS_IN_DAY;
    case OnCallRotationVariant.WEEKLY:
      return 7 * MS_IN_DAY;
    case OnCallRotationVariant.FOLLOW_THE_SUN:
      return Math.max(MS_IN_HOUR, MS_IN_DAY / Math.max(1, participantCount));
    default:
      return 7 * MS_IN_DAY;
  }
};

'use client';

import { upcomingOnCallShifts, type OnCallSchedule } from '@/entities/on-call-schedule';
import type { UserBadgeValue } from '@/shared/ui/list-meta';
import { createDateFormatter } from '@/shared/lib/date';
import { alertingStatusMeta } from '../../shared/lib/status';
import { useCurrentOnCall } from './use-current-on-call';

/**
 * What one rotation row shows: who has the pager now (as the API answers it,
 * overrides included) and when it next changes hands, on the rotation's clock.
 */
export const useOnCallRow = (
  schedule: OnCallSchedule,
  badgeFor: (userId: string) => UserBadgeValue | null
) => {
  const currentQuery = useCurrentOnCall(schedule.id, schedule.enabled);
  const participant = currentQuery.data?.participant ?? null;

  const clock = createDateFormatter(schedule.timezone);
  const now = new Date();
  const next = upcomingOnCallShifts(
    {
      variant: schedule.variant,
      startsAt: schedule.startsAt,
      participantCount: schedule.participants.length,
    },
    now,
    2
  ).find((shift) => shift.startsAt > now);

  const status = !schedule.enabled
    ? alertingStatusMeta.paused
    : !currentQuery.isLoading && !participant
      ? alertingStatusMeta.nobody
      : alertingStatusMeta.active;

  return {
    status,
    onCall: participant ? badgeFor(participant.userId) : null,
    isLoadingOnCall: schedule.enabled && currentQuery.isLoading,
    nextHandoff: schedule.enabled && next ? clock.monthDayTime(next.startsAt) : null,
  };
};

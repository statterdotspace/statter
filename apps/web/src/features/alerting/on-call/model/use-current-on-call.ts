'use client';

import { useQuery } from '@tanstack/react-query';
import { onCallScheduleApi } from '@/shared/api';

/** Who has the pager right now — the same answer the escalation runner uses. */
export const useCurrentOnCall = (scheduleId: string, enabled = true) =>
  useQuery({
    queryKey: ['on-call-current', scheduleId],
    queryFn: () => onCallScheduleApi.current(scheduleId),
    enabled: enabled && Boolean(scheduleId),
    // The rotation only turns over at the handoff time; a minute is plenty.
    staleTime: 60_000,
  });

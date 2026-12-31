'use client';

import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { monitorApi } from '@/shared/api';

/** Monitors and their distinct domains, offered in the analytics filter menu. */
export const useAnalyticsFilterOptions = () => {
  const monitorsQuery = useQuery({
    queryKey: ['monitors', 'analytics-filter'],
    queryFn: () => monitorApi.list({ perPage: 100, page: 1 }),
    staleTime: 60_000,
  });

  const monitors = useMemo(() => monitorsQuery.data?.data ?? [], [monitorsQuery.data?.data]);
  const domains = useMemo(
    () =>
      Array.from(
        new Set(monitors.map((m) => m.domain).filter((d): d is string => Boolean(d)))
      ).sort(),
    [monitors]
  );

  return { monitors, domains, isLoading: monitorsQuery.isLoading };
};

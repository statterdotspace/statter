'use client';

import { useQuery } from '@tanstack/react-query';
import { monitorApi } from '@/shared/api';

/** Monitors a window can be scoped to; shared by the scope picker and the preview. */
export const useMaintenanceMonitorOptions = () => {
  const monitorsQuery = useQuery({
    queryKey: ['monitors', 'for-maintenance-select'],
    queryFn: () => monitorApi.list({ page: 1, perPage: 100 }),
  });

  return {
    monitors: monitorsQuery.data?.data ?? [],
    isLoading: monitorsQuery.isLoading,
  };
};

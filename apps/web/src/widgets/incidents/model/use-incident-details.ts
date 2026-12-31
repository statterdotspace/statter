'use client';

import { useQuery } from '@tanstack/react-query';
import { incidentApi } from '@/shared/api';

/** The incident behind the details page. */
export const useIncidentDetails = (monitorId: string, incidentId: string) => {
  const query = useQuery({
    queryKey: ['incident', monitorId, incidentId],
    queryFn: () => incidentApi.getById(monitorId, incidentId),
  });

  return { incident: query.data ?? null, isLoading: query.isLoading };
};

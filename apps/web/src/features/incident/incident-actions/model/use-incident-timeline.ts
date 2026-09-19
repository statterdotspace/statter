'use client';

import { useQuery } from '@tanstack/react-query';
import { incidentApi } from '@/shared/api';

/** Detection, every notification, acknowledgements, comments, resolution. */
export const useIncidentTimeline = (incidentId: string) =>
  useQuery({
    queryKey: ['incident-timeline', incidentId],
    queryFn: () => incidentApi.timeline(incidentId),
    enabled: Boolean(incidentId),
  });

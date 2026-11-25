'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { statusPageKeys } from '@/entities/status-page';
import type { StatusPageComponent } from '@/entities/status-page';
import { incidentApi, statusPageApi } from '@/shared/api';
import { PUBLISH_INCIDENT_PARAM, PUBLISH_MONITOR_PARAM } from '@/shared/config';
import { useDateFormatter } from '@/shared/lib/date';
import { useQueryFilters } from '@/shared/lib/hooks/use-query-filters';
import { buildStatusPageIncidentDraft } from '../lib/source-incident-draft';
import type { useStatusPageIncidents } from './use-status-page-incidents';

const HANDOFF_KEYS = [PUBLISH_INCIDENT_PARAM, PUBLISH_MONITOR_PARAM] as const;

interface Handoff {
  incidentId: string;
  monitorId: string;
}

interface UseIncidentPublishHandoffParams {
  statusPageId: string;
  components: StatusPageComponent[];
  incidents: Pick<ReturnType<typeof useStatusPageIncidents>, 'openCreateWithSource' | 'openUpdate'>;
  isReady: boolean;
}

export const useIncidentPublishHandoff = ({
  statusPageId,
  components,
  incidents,
  isReady,
}: UseIncidentPublishHandoffParams) => {
  const formatter = useDateFormatter();
  const { values, setValues } = useQueryFilters({ keys: HANDOFF_KEYS });
  const [handoff, setHandoff] = useState<Handoff | null>(null);
  const acceptedRef = useRef<string | null>(null);
  const openedRef = useRef<string | null>(null);

  const incidentId = values[PUBLISH_INCIDENT_PARAM];
  const monitorId = values[PUBLISH_MONITOR_PARAM];

  useEffect(() => {
    if (!incidentId || !monitorId) return;
    if (acceptedRef.current === incidentId) return;

    acceptedRef.current = incidentId;
    setHandoff({ incidentId, monitorId });
    setValues({ [PUBLISH_INCIDENT_PARAM]: undefined, [PUBLISH_MONITOR_PARAM]: undefined });
  }, [incidentId, monitorId, setValues]);

  const sourceQuery = useQuery({
    queryKey: ['incident', handoff?.monitorId, handoff?.incidentId],
    queryFn: () => incidentApi.getById(handoff!.monitorId, handoff!.incidentId),
    enabled: Boolean(handoff),
  });

  const publishedQuery = useQuery({
    queryKey: [
      ...statusPageKeys.incidents(statusPageId),
      { sourceIncidentId: handoff?.incidentId },
    ],
    queryFn: () =>
      statusPageApi.listIncidents(statusPageId, {
        sourceIncidentId: handoff!.incidentId,
        perPage: 1,
      }),
    enabled: Boolean(handoff),
  });

  useEffect(() => {
    if (!handoff || !isReady) return;
    if (openedRef.current === handoff.incidentId) return;
    if (sourceQuery.isPending || publishedQuery.isPending) return;

    openedRef.current = handoff.incidentId;
    setHandoff(null);

    if (!sourceQuery.data) {
      toast.error('That incident could not be loaded');
      return;
    }

    const published = publishedQuery.data?.data[0];

    if (published) {
      toast.info('Already published here — post an update instead');
      incidents.openUpdate(published);
      return;
    }

    incidents.openCreateWithSource(
      buildStatusPageIncidentDraft({ incident: sourceQuery.data, components, formatter }),
      { incidentId: sourceQuery.data.id, monitorName: sourceQuery.data.monitor.name }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    handoff,
    isReady,
    sourceQuery.isPending,
    sourceQuery.data,
    publishedQuery.isPending,
    publishedQuery.data,
    components,
    formatter,
  ]);
};

'use client';

import { useState } from 'react';
import type { Incident } from '@/entities/incident';
import { selectTimelineEvents, type TimelineFilter } from '../lib/timeline-events';
import { useIncidentActions } from './use-incident-actions';
import { useIncidentTimeline } from './use-incident-timeline';

export type ActivityComposerMode = 'comment' | 'note';

/**
 * The activity feed under the incident: the timeline query, its filter tab and
 * sort order, and the comment / internal-note composer at the bottom.
 */
export const useIncidentActivity = (incident: Incident) => {
  const timelineQuery = useIncidentTimeline(incident.id);
  const actions = useIncidentActions({
    incidentId: incident.id,
    monitorId: incident.monitorId,
  });

  const [draft, setDraft] = useState('');
  const [mode, setMode] = useState<ActivityComposerMode>('comment');
  const [filter, setFilter] = useState<TimelineFilter>('all');
  const [newestFirst, setNewestFirst] = useState(true);

  const allEvents = timelineQuery.data ?? [];

  const submit = async () => {
    const message = draft.trim();
    if (!message) return;

    await actions[mode](message);
    setDraft('');
  };

  return {
    totalCount: allEvents.length,
    events: selectTimelineEvents(allEvents, filter, newestFirst),
    isLoading: timelineQuery.isLoading,
    isError: timelineQuery.isError,
    retry: () => timelineQuery.refetch(),
    filter,
    setFilter,
    newestFirst,
    setNewestFirst,
    draft,
    setDraft,
    mode,
    setMode,
    submit,
    canSubmit: Boolean(draft.trim()) && !actions.isCommenting,
  };
};

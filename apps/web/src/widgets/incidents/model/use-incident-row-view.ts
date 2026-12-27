'use client';

import { formatDistanceToNowStrict } from 'date-fns';
import {
  getIncidentDurationSeconds,
  getIncidentPhase,
  incidentPhaseMeta,
  incidentSeverityMeta,
  incidentTriggerIcon,
  incidentTriggerLabel,
  isIncidentAlarming,
  type Incident,
} from '@/entities/incident';
import { formatDurationSeconds, monitorRegionLabel } from '@/entities/monitor';
import { toUserBadge } from '@/entities/user';
import { useDateFormatter } from '@/shared/lib/date';

/**
 * Everything an incident row or card renders, derived once: phase and severity
 * as dots, how long it has run, which regions saw it, who owns it and when it
 * started.
 */
export const useIncidentRowView = (incident: Incident) => {
  const formatter = useDateFormatter();
  const phase = getIncidentPhase(incident);
  const isOpen = incident.status === 'open';
  const duration = formatDurationSeconds(getIncidentDurationSeconds(incident));

  return {
    phase,
    phaseMeta: incidentPhaseMeta[phase],
    severityMeta: incidentSeverityMeta[incident.severity],
    isOpen,
    isAlarming: isIncidentAlarming(incident),
    triggerLabel: incidentTriggerLabel[incident.trigger],
    TriggerIcon: incidentTriggerIcon[incident.trigger],
    summary: incident.summary || 'The monitor reported an unexpected result.',
    regions: (incident.affectedRegions ?? []).map(monitorRegionLabel),
    owner: toUserBadge(incident.assignee),
    durationLabel: isOpen ? `${duration} so far` : duration,
    startedRelative: formatDistanceToNowStrict(new Date(incident.startedAt), { addSuffix: true }),
    startedExact: formatter.dateTime(incident.startedAt),
    resolvedExact: incident.resolvedAt ? formatter.dateTime(incident.resolvedAt) : null,
  };
};

export type IncidentRowView = ReturnType<typeof useIncidentRowView>;

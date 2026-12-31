'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import {
  getIncidentDurationSeconds,
  getIncidentPhase,
  incidentPhaseMeta,
  incidentSeverityMeta,
  incidentTriggerIcon,
  incidentTriggerLabel,
  type Incident,
} from '@/entities/incident';
import { formatDurationSeconds } from '@/entities/monitor';
import { useDateFormatter } from '@/shared/lib/date';

/** Short, human-scannable handle for an incident, like an issue key. */
export const getIncidentShortId = (incidentId: string) =>
  `INC-${incidentId.slice(0, 8).toUpperCase()}`;

const secondsBetween = (start: string, end: string) =>
  Math.max(0, Math.floor((new Date(end).getTime() - new Date(start).getTime()) / 1000));

/**
 * Everything the incident page renders about one incident, derived once:
 * the title line, phase and severity, the time properties and the copy
 * actions for its id and link.
 */
export const useIncidentDetailsView = (incident: Incident) => {
  const formatter = useDateFormatter();
  const [copiedId, setCopiedId] = useState(false);

  const phase = getIncidentPhase(incident);
  const isOpen = incident.status === 'open';
  const duration = formatDurationSeconds(getIncidentDurationSeconds(incident));

  const copy = async (value: string, message: string) => {
    try {
      if (!navigator.clipboard) throw new Error('Clipboard API is not available');
      await navigator.clipboard.writeText(value);
      toast.success(message);
      return true;
    } catch {
      toast.error('Could not copy to the clipboard');
      return false;
    }
  };

  const copyId = async () => {
    if (!(await copy(incident.id, 'Incident ID copied'))) return;
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1500);
  };

  const copyLink = () => copy(window.location.href, 'Link copied');

  return {
    shortId: getIncidentShortId(incident.id),
    phase,
    phaseMeta: incidentPhaseMeta[phase],
    severityMeta: incidentSeverityMeta[incident.severity],
    isOpen,
    triggerLabel: incidentTriggerLabel[incident.trigger],
    TriggerIcon: incidentTriggerIcon[incident.trigger],
    durationLabel: isOpen ? `${duration} so far` : duration,
    timeToAcknowledgeLabel: incident.acknowledgedAt
      ? formatDurationSeconds(secondsBetween(incident.startedAt, incident.acknowledgedAt))
      : null,
    startedExact: formatter.dateTimeSeconds(incident.startedAt),
    resolvedExact: incident.resolvedAt ? formatter.dateTimeSeconds(incident.resolvedAt) : null,
    copiedId,
    copyId,
    copyLink,
  };
};

export type IncidentDetailsView = ReturnType<typeof useIncidentDetailsView>;

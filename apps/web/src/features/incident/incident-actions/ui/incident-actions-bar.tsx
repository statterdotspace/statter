'use client';

import { BellOff, CheckCircle2, CircleDot, ShieldCheck, SignalHigh, UserRound } from 'lucide-react';
import {
  getIncidentPhase,
  incidentPhaseMeta,
  incidentSeverityLabel,
  incidentSeverityMeta,
  incidentSeverityOptions,
  type Incident,
  type IncidentSeverity,
} from '@/entities/incident';
import { useDateFormatter } from '@/shared/lib/date';
import { cn } from '@/shared/lib/utils';
import {
  PropertyList,
  PropertyRow,
  PropertySection,
  propertyTriggerClass,
} from '@/shared/ui/property-list';
import { Button } from '@statter/ui/components/button';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@statter/ui/components/select';
import { useIncidentActions } from '../model/use-incident-actions';
import { useIncidentAssignees } from '../model/use-incident-assignees';

/** Sentinel for the select, which cannot hold an empty string value. */
const UNASSIGNED = '__unassigned__';

const Dot = ({ className }: { className: string }) => (
  <span aria-hidden className={cn('size-2 shrink-0 rounded-full', className)} />
);

interface IncidentActionsBarProps {
  incident: Incident;
}

/**
 * Acknowledge, assign, re-grade and resolve — the four things a responder does
 * without leaving the page the alert pointed at. Rendered as the editable top
 * of the incident's property panel.
 */
const IncidentActionsBar = ({ incident }: IncidentActionsBarProps) => {
  const formatter = useDateFormatter();
  const actions = useIncidentActions({
    incidentId: incident.id,
    monitorId: incident.monitorId,
  });
  const { members } = useIncidentAssignees();

  const isResolved = incident.status === 'resolved';
  const isAcknowledged = Boolean(incident.acknowledgedAt);
  const phase = getIncidentPhase(incident);
  const openLabel = incidentPhaseMeta[isResolved ? 'unacknowledged' : phase].label;

  return (
    <div className="space-y-3">
      {isResolved ? (
        <p className="px-2 text-xs text-muted-foreground">
          This incident is closed. You can still add notes to the activity.
        </p>
      ) : (
        <div className="space-y-2 px-2">
          <div className="flex gap-2">
            {!isAcknowledged ? (
              <Button
                className="flex-1"
                onClick={actions.acknowledge}
                disabled={actions.isAcknowledging}
              >
                <ShieldCheck className="size-4" />
                Acknowledge
              </Button>
            ) : null}
            <Button
              variant="outline"
              className="flex-1"
              onClick={actions.resolve}
              disabled={actions.isResolving}
            >
              <CheckCircle2 className="size-4" />
              Resolve
            </Button>
          </div>
          {incident.escalationNextAt && !isAcknowledged ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-orange-600 dark:text-orange-400">
              <BellOff className="size-3.5" />
              Escalates {formatter.timeSeconds(incident.escalationNextAt)}
            </span>
          ) : null}
        </div>
      )}

      <PropertySection title="Properties">
        <PropertyList>
          <PropertyRow label="Status" icon={CircleDot}>
            <Select
              items={{ open: openLabel, resolved: incidentPhaseMeta.resolved.label }}
              value={incident.status}
              onValueChange={(value) => {
                if (value === 'resolved' && !isResolved) actions.resolve();
              }}
              disabled={isResolved || actions.isResolving}
            >
              <SelectTrigger className={propertyTriggerClass} aria-label="Status">
                <Dot className={incidentPhaseMeta[phase].dotClass} />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="open">
                    <Dot
                      className={incidentPhaseMeta[isResolved ? 'unacknowledged' : phase].dotClass}
                    />
                    {openLabel}
                  </SelectItem>
                  <SelectItem value="resolved">
                    <Dot className={incidentPhaseMeta.resolved.dotClass} />
                    {incidentPhaseMeta.resolved.label}
                  </SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </PropertyRow>

          <PropertyRow label="Severity" icon={SignalHigh}>
            <Select
              items={incidentSeverityLabel}
              value={incident.severity}
              onValueChange={(value) => value && actions.changeSeverity(value as IncidentSeverity)}
              disabled={isResolved || actions.isChangingSeverity}
            >
              <SelectTrigger className={propertyTriggerClass} aria-label="Severity">
                <Dot className={incidentSeverityMeta[incident.severity].dotClass} />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {incidentSeverityOptions.map((severity) => (
                    <SelectItem key={severity} value={severity}>
                      <Dot className={incidentSeverityMeta[severity].dotClass} />
                      {incidentSeverityLabel[severity]}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </PropertyRow>

          <PropertyRow label="Assignee" icon={UserRound}>
            <Select
              items={{
                [UNASSIGNED]: 'Unassigned',
                ...(incident.assigneeId ? { [incident.assigneeId]: 'Former member' } : {}),
                ...Object.fromEntries(members.map((member) => [member.userId, member.email])),
              }}
              value={incident.assigneeId ?? UNASSIGNED}
              onValueChange={(value) =>
                actions.assign(!value || value === UNASSIGNED ? null : value)
              }
              disabled={isResolved || actions.isAssigning}
            >
              <SelectTrigger
                className={cn(
                  propertyTriggerClass,
                  !incident.assigneeId && 'text-muted-foreground'
                )}
                aria-label="Assignee"
              >
                <SelectValue placeholder="Assign to…" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={UNASSIGNED}>Unassigned</SelectItem>
                  {members.map((member) => (
                    <SelectItem key={member.userId} value={member.userId}>
                      {member.email}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </PropertyRow>
        </PropertyList>
      </PropertySection>
    </div>
  );
};

export { IncidentActionsBar };

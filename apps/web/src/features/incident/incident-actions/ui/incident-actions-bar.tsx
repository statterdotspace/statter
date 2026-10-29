'use client';

import { useQuery } from '@tanstack/react-query';
import { BellOff, CheckCircle2, ShieldCheck, UserRound } from 'lucide-react';
import {
  incidentSeverityLabel,
  incidentSeverityOptions,
  type Incident,
  type IncidentSeverity,
} from '@/entities/incident';
import { workspaceApi } from '@/shared/api';
import { Button } from '@statter/ui/components/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@statter/ui/components/select';
import { useIncidentActions } from '../model/use-incident-actions';
import { SelectGroup } from '@statter/ui/components';

/** Sentinel for the select, which cannot hold an empty string value. */
const UNASSIGNED = '__unassigned__';

interface IncidentActionsBarProps {
  incident: Incident;
}

/**
 * Acknowledge, assign, re-grade and resolve — the four things a responder does
 * without leaving the page the alert pointed at.
 */
const IncidentActionsBar = ({ incident }: IncidentActionsBarProps) => {
  const actions = useIncidentActions({
    incidentId: incident.id,
    monitorId: incident.monitorId,
  });

  const membersQuery = useQuery({
    queryKey: ['workspace-members', 'assignable'],
    queryFn: () => workspaceApi.listMembers({ perPage: 100 }),
  });

  const isResolved = incident.status === 'resolved';
  const isAcknowledged = Boolean(incident.acknowledgedAt);

  // Pending invitations have no account yet, so they cannot own an incident.
  const assignable = (membersQuery.data?.data ?? []).filter((member) => member.userId);

  const assignee = assignable.find((member) => member.userId === incident.assigneeId);

  if (isResolved) {
    return (
      <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-500">
          <CheckCircle2 className="size-4" /> Incident resolved
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          This incident is closed. You can still add notes to the timeline.
        </p>
        <dl className="space-y-3 border-t border-border pt-3 text-xs">
          <div>
            <dt className="text-neutral-500">Assigned to</dt>
            <dd className="mt-1 break-all font-medium">
              {assignee?.email ?? (incident.assigneeId ? 'Former workspace member' : 'Unassigned')}
            </dd>
          </div>
          <div>
            <dt className="text-neutral-500">Acknowledged</dt>
            <dd className="mt-1 font-medium">
              {incident.acknowledgedAt
                ? new Date(incident.acknowledgedAt).toLocaleString('uk-UA')
                : 'Not acknowledged'}
            </dd>
          </div>
          <div>
            <dt className="text-neutral-500">Escalation reached</dt>
            <dd className="mt-1 font-medium">
              {incident.escalationTier > 0 ? `Tier ${incident.escalationTier}` : 'Not escalated'}
            </dd>
          </div>
        </dl>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div>
        <h3 className="text-base font-semibold">Response</h3>
        <div className="mt-2 h-px bg-border" />
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Take ownership and coordinate the response.
      </p>
      <Button
        size="sm"
        onClick={actions.acknowledge}
        disabled={isResolved || isAcknowledged || actions.isAcknowledging}
      >
        <ShieldCheck className="mr-1.5 size-4" />
        {isAcknowledged ? 'Acknowledged' : 'Acknowledge'}
      </Button>

      <p className="text-xs font-medium text-muted-foreground">Assigned to</p>
      <Select
        items={{
          [UNASSIGNED]: 'Unassigned',
          ...Object.fromEntries(
            assignable.map((member) => [member.userId as string, member.email])
          ),
        }}
        value={incident.assigneeId ?? UNASSIGNED}
        onValueChange={(value) => actions.assign(!value || value === UNASSIGNED ? null : value)}
        disabled={isResolved || actions.isAssigning}
      >
        <SelectTrigger size="sm" className="w-full" aria-label="Assigned to">
          <UserRound className="size-4 text-muted-foreground" />
          <SelectValue placeholder="Assign to…" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={UNASSIGNED}>Unassigned</SelectItem>
            {assignable.map((member) => (
              <SelectItem key={member.userId} value={member.userId as string}>
                {member.email}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>

      <p className="text-xs font-medium text-muted-foreground">Severity</p>
      <Select
        items={incidentSeverityLabel}
        value={incident.severity}
        onValueChange={(value) => value && actions.changeSeverity(value as IncidentSeverity)}
        disabled={isResolved || actions.isChangingSeverity}
      >
        <SelectTrigger size="sm" className="w-full" aria-label="Severity">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {incidentSeverityOptions.map((severity) => (
              <SelectItem key={severity} value={severity}>
                {incidentSeverityLabel[severity]}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>

      <div className="flex flex-col gap-3 border-t border-border pt-3">
        {!isResolved && incident.escalationNextAt && !isAcknowledged ? (
          <span className="inline-flex items-center gap-1.5 text-xs text-orange-600">
            <BellOff className="size-3.5" />
            Escalates {new Date(incident.escalationNextAt).toLocaleTimeString('uk-UA')}
          </span>
        ) : null}

        <Button
          size="sm"
          variant="outline"
          onClick={actions.resolve}
          disabled={isResolved || actions.isResolving}
        >
          <CheckCircle2 className="mr-1.5 size-4" />
          Resolve
        </Button>
      </div>
    </section>
  );
};

export { IncidentActionsBar };

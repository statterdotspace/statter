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
import { useDateFormatter } from '@/shared/lib/date';
import { Button } from '@statter/ui/components/button';
import { Card, CardContent, CardHeader, CardTitle } from '@statter/ui/components/card';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@statter/ui/components/select';
import { Separator } from '@statter/ui/components/separator';
import { FieldLabel } from '@statter/ui/components/field-label';
import { useIncidentActions } from '../model/use-incident-actions';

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
  const formatter = useDateFormatter();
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

  return (
    <Card className="gap-0 py-0">
      <CardHeader className="gap-1 px-5 pt-5">
        <CardTitle className="text-base font-semibold">Response</CardTitle>
        <p className="text-sm text-muted-foreground">
          {isResolved
            ? 'This incident is closed. You can still add notes to the timeline.'
            : 'Take ownership and coordinate the response.'}
        </p>
      </CardHeader>

      <CardContent className="space-y-4 px-5 pt-4 pb-5">
        <div className="space-y-2">
          <Button
            className="w-full"
            onClick={actions.acknowledge}
            disabled={isResolved || isAcknowledged || actions.isAcknowledging}
          >
            <ShieldCheck className="size-4" />
            {isAcknowledged ? 'Acknowledged' : 'Acknowledge'}
          </Button>
          <Button
            variant="outline"
            className="w-full"
            onClick={actions.resolve}
            disabled={isResolved || actions.isResolving}
          >
            <CheckCircle2 className="size-4" />
            {isResolved ? 'Resolved' : 'Resolve'}
          </Button>
        </div>

        {!isResolved && incident.escalationNextAt && !isAcknowledged ? (
          <span className="inline-flex items-center gap-1.5 text-xs text-orange-600 dark:text-orange-400">
            <BellOff className="size-3.5" />
            Escalates {formatter.timeSeconds(incident.escalationNextAt)}
          </span>
        ) : null}

        <Separator />

        <div className="space-y-1.5">
          <FieldLabel className="text-sm text-muted-foreground">Assigned to</FieldLabel>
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
            <SelectTrigger className="w-full" aria-label="Assigned to">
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
        </div>

        <div className="space-y-1.5">
          <FieldLabel className="text-sm text-muted-foreground">Severity</FieldLabel>
          <Select
            items={incidentSeverityLabel}
            value={incident.severity}
            onValueChange={(value) => value && actions.changeSeverity(value as IncidentSeverity)}
            disabled={isResolved || actions.isChangingSeverity}
          >
            <SelectTrigger className="w-full" aria-label="Severity">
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
        </div>

        <div className="space-y-1.5">
          <FieldLabel className="text-sm text-muted-foreground">Status</FieldLabel>
          <Select
            items={{ open: 'Open', resolved: 'Resolved' }}
            value={incident.status}
            onValueChange={(value) => {
              if (value === 'resolved' && !isResolved) actions.resolve();
            }}
            disabled={isResolved || actions.isResolving}
          >
            <SelectTrigger className="w-full" aria-label="Status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="open">Open</SelectItem>
                <SelectItem value="resolved">Resolved</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </CardContent>
    </Card>
  );
};

export { IncidentActionsBar };

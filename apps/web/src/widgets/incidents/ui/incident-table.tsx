'use client';

import Link from 'next/link';
import { PublishToStatusPageButton } from '@/features/incident';
import type { Incident } from '@/entities/incident';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@statter/ui/components/table';
import { cn } from '@/shared/lib/utils';
import { useIncidentRowView } from '../model/use-incident-row-view';
import {
  IncidentDuration,
  IncidentOwner,
  IncidentPhaseIndicator,
  IncidentRegions,
  IncidentSeverityIndicator,
  IncidentStartedAt,
  IncidentTrigger,
} from './incident-meta';

interface IncidentTableProps {
  incidents: Incident[];
  workspaceSlug: string;
  displayProperties: string[];
}

interface IncidentTableRowProps {
  incident: Incident;
  workspaceSlug: string;
  has: (property: string) => boolean;
}

const IncidentTableRow = ({ incident, workspaceSlug, has }: IncidentTableRowProps) => {
  const view = useIncidentRowView(incident);
  const PhaseIcon = view.phaseMeta.icon;

  return (
    <TableRow
      className={cn('h-14', view.isAlarming && 'bg-destructive/[0.03] hover:bg-destructive/[0.06]')}
    >
      <TableCell
        className={cn(
          'relative max-w-[360px]',
          view.isAlarming &&
            'before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-destructive'
        )}
      >
        <Link
          href={`/${workspaceSlug}/monitors/${incident.monitorId}/incidents/${incident.id}`}
          className="group/name flex min-w-0 items-center gap-2.5"
        >
          {has('icon') ? (
            <span
              className={cn(
                'flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground',
                view.isAlarming && 'border-destructive/30 text-destructive'
              )}
              title={view.phaseMeta.label}
            >
              <PhaseIcon className="size-3.5" aria-hidden />
            </span>
          ) : null}
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-medium text-foreground transition-colors group-hover/name:text-primary">
              {incident.monitor.name}
            </span>
            {has('summary') ? (
              <span className="truncate text-xs text-muted-foreground">{view.summary}</span>
            ) : null}
          </span>
        </Link>
      </TableCell>
      {has('status') ? (
        <TableCell>
          <IncidentPhaseIndicator view={view} />
        </TableCell>
      ) : null}
      {has('severity') ? (
        <TableCell>
          <IncidentSeverityIndicator view={view} />
        </TableCell>
      ) : null}
      {has('trigger') ? (
        <TableCell>
          <IncidentTrigger view={view} />
        </TableCell>
      ) : null}
      {has('regions') ? (
        <TableCell className="max-w-[160px]">
          <IncidentRegions view={view} />
        </TableCell>
      ) : null}
      {has('startedAt') ? (
        <TableCell className="text-xs text-muted-foreground">
          <IncidentStartedAt view={view} />
        </TableCell>
      ) : null}
      {has('duration') ? (
        <TableCell>
          <IncidentDuration view={view} />
        </TableCell>
      ) : null}
      {has('owner') ? (
        <TableCell>
          <IncidentOwner view={view} />
        </TableCell>
      ) : null}
      <TableCell className="text-right">
        <PublishToStatusPageButton
          incidentId={incident.id}
          monitorId={incident.monitorId}
          workspaceSlug={workspaceSlug}
          variant="ghost"
          size="sm"
          label="Publish"
        />
      </TableCell>
    </TableRow>
  );
};

const IncidentTable = ({ incidents, workspaceSlug, displayProperties }: IncidentTableProps) => {
  const has = (property: string) => displayProperties.includes(property);

  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-background">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/50">
            <TableHead>Monitor</TableHead>
            {has('status') ? <TableHead>Status</TableHead> : null}
            {has('severity') ? <TableHead>Severity</TableHead> : null}
            {has('trigger') ? <TableHead>Trigger</TableHead> : null}
            {has('regions') ? <TableHead>Regions</TableHead> : null}
            {has('startedAt') ? <TableHead>Started</TableHead> : null}
            {has('duration') ? <TableHead>Duration</TableHead> : null}
            {has('owner') ? <TableHead>Owner</TableHead> : null}
            <TableHead className="w-10" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {incidents.map((incident) => (
            <IncidentTableRow
              key={incident.id}
              incident={incident}
              workspaceSlug={workspaceSlug}
              has={has}
            />
          ))}
        </TableBody>
      </Table>
    </div>
  );
};

export { IncidentTable };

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

/** Row actions stay out of the way until the row is hovered or focused. */
const revealOnHoverClass =
  'text-muted-foreground opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100 focus-visible:opacity-100 data-popup-open:opacity-100';

const IncidentTableRow = ({ incident, workspaceSlug, has }: IncidentTableRowProps) => {
  const view = useIncidentRowView(incident);
  const PhaseIcon = view.phaseMeta.icon;

  return (
    <TableRow className="group/row h-10 hover:bg-muted/40">
      <TableCell
        className={cn(
          'relative max-w-[420px] py-1.5',
          view.isAlarming &&
            'before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-destructive'
        )}
      >
        <Link
          href={`/${workspaceSlug}/monitors/${incident.monitorId}/incidents/${incident.id}`}
          className="group/name flex min-w-0 items-center gap-2"
        >
          {has('icon') ? (
            <span
              className={cn(
                'flex shrink-0 text-muted-foreground',
                view.isAlarming && 'text-destructive'
              )}
              title={view.phaseMeta.label}
            >
              <PhaseIcon className="size-3.5" aria-hidden />
            </span>
          ) : null}
          <span className="shrink-0 truncate font-medium text-foreground transition-colors group-hover/name:text-primary">
            {incident.monitor.name}
          </span>
          {has('summary') ? (
            <span className="min-w-0 truncate text-xs text-muted-foreground" title={view.summary}>
              {view.summary}
            </span>
          ) : null}
        </Link>
      </TableCell>
      {has('status') ? (
        <TableCell className="py-1.5">
          <IncidentPhaseIndicator view={view} />
        </TableCell>
      ) : null}
      {has('severity') ? (
        <TableCell className="py-1.5">
          <IncidentSeverityIndicator view={view} />
        </TableCell>
      ) : null}
      {has('trigger') ? (
        <TableCell className="py-1.5">
          <IncidentTrigger view={view} />
        </TableCell>
      ) : null}
      {has('regions') ? (
        <TableCell className="max-w-[180px] py-1.5">
          <IncidentRegions view={view} />
        </TableCell>
      ) : null}
      {has('startedAt') ? (
        <TableCell className="py-1.5 text-xs text-muted-foreground">
          <IncidentStartedAt view={view} />
        </TableCell>
      ) : null}
      {has('duration') ? (
        <TableCell className="py-1.5">
          <IncidentDuration view={view} className="px-0" />
        </TableCell>
      ) : null}
      {has('owner') ? (
        <TableCell className="py-1.5">
          <IncidentOwner view={view} />
        </TableCell>
      ) : null}
      <TableCell className="py-1.5 text-right">
        <PublishToStatusPageButton
          incidentId={incident.id}
          monitorId={incident.monitorId}
          workspaceSlug={workspaceSlug}
          variant="ghost"
          size="sm"
          label="Publish"
          className={revealOnHoverClass}
        />
      </TableCell>
    </TableRow>
  );
};

const IncidentTable = ({ incidents, workspaceSlug, displayProperties }: IncidentTableProps) => {
  const has = (property: string) => displayProperties.includes(property);

  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-background">
      <Table className="text-sm">
        <TableHeader>
          <TableRow className="hover:bg-transparent [&>th]:h-8 [&>th]:text-xs [&>th]:font-medium [&>th]:text-muted-foreground">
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

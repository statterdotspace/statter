'use client';

import Link from 'next/link';
import { CalendarClock, MapPin } from 'lucide-react';
import { PublishToStatusPageButton } from '@/features/incident';
import type { Incident } from '@/entities/incident';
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

interface IncidentListItemProps {
  incident: Incident;
  workspaceSlug: string;
  displayProperties: string[];
}

const IncidentListItem = ({
  incident,
  workspaceSlug,
  displayProperties,
}: IncidentListItemProps) => {
  const view = useIncidentRowView(incident);
  const has = (property: string) => displayProperties.includes(property);
  const PhaseIcon = view.phaseMeta.icon;

  return (
    <article
      className={cn(
        'group/row flex items-start gap-3 rounded-xl border border-border bg-background px-4 py-3 shadow-xs transition-colors hover:border-foreground/25',
        view.isAlarming && 'border-destructive/30 hover:border-destructive/50'
      )}
    >
      <div
        className={cn(
          'relative mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground',
          view.isAlarming && 'border-destructive/30 text-destructive',
          !has('icon') && 'border-dashed text-transparent'
        )}
        title={view.phaseMeta.label}
      >
        <PhaseIcon className="size-5" aria-hidden />
        {view.phase === 'unacknowledged' ? (
          <span
            aria-hidden
            className="absolute inset-0 rounded-full border border-destructive/40 opacity-0 motion-safe:animate-ping motion-safe:opacity-100"
          />
        ) : null}
      </div>

      <Link
        href={`/${workspaceSlug}/monitors/${incident.monitorId}/incidents/${incident.id}`}
        className="min-w-0 flex-1 space-y-1.5 px-1 py-0.5"
      >
        <div className="flex min-w-0 items-center gap-3">
          <p className="min-w-0 truncate text-md leading-none font-semibold text-foreground transition-colors hover:text-primary">
            {incident.monitor.name}
          </p>
          {has('status') ? <IncidentPhaseIndicator view={view} /> : null}
          {has('severity') ? <IncidentSeverityIndicator view={view} /> : null}
        </div>

        {has('summary') ? (
          <p className="truncate text-sm text-muted-foreground">{view.summary}</p>
        ) : null}

        {has('trigger') || has('regions') || has('startedAt') || has('owner') ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
            {has('trigger') ? <IncidentTrigger view={view} /> : null}
            {has('regions') && view.regions.length > 0 ? (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-3.5" />
                <IncidentRegions view={view} />
              </span>
            ) : null}
            {has('startedAt') ? (
              <span className="inline-flex items-center gap-1.5">
                <CalendarClock className="size-3.5" />
                <IncidentStartedAt view={view} />
              </span>
            ) : null}
            {has('owner') ? <IncidentOwner view={view} /> : null}
          </div>
        ) : null}
      </Link>

      <div className="flex shrink-0 flex-col items-end gap-2">
        {has('duration') && <IncidentDuration view={view} className="px-0 font-medium" />}
        <PublishToStatusPageButton
          incidentId={incident.id}
          monitorId={incident.monitorId}
          workspaceSlug={workspaceSlug}
          variant="ghost"
          size="sm"
          label="Publish"
          className="text-muted-foreground opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100 focus-visible:opacity-100 data-popup-open:opacity-100"
        />
      </div>
    </article>
  );
};

export { IncidentListItem };

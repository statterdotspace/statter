'use client';

import type { StatusPageIncident } from '@/entities/status-page';
import {
  INCIDENT_IMPACT_CLASS,
  INCIDENT_IMPACT_LABEL,
  INCIDENT_STATUS_LABEL,
} from '@/entities/status-page';
import { Button } from '@statter/ui/components/button';
import { ChevronDown, Plus, Radar, Trash2 } from 'lucide-react';
import { useDateFormatter } from '@/shared/lib/date';
import { StatusDot } from '@/shared/ui/list-meta';
import { cn } from '@/shared/lib/utils';

interface IncidentCardProps {
  incident: StatusPageIncident;
  onAddUpdate: () => void;
  onDelete: () => void;
}

const chipClass =
  'inline-flex h-5 items-center gap-1 rounded-md px-1.5 text-[11px] leading-none font-medium';

const IncidentCard = ({ incident, onAddUpdate, onDelete }: IncidentCardProps) => {
  const formatter = useDateFormatter();
  const updates = [...incident.updates].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const [latestUpdate, ...history] = updates;
  const isResolved = incident.status === 'resolved';

  return (
    <article className="overflow-hidden rounded-lg border border-border bg-background">
      <div className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <StatusDot
              meta={{
                label: INCIDENT_STATUS_LABEL[incident.status],
                dotClass: isResolved ? 'bg-emerald-500' : 'bg-amber-500',
                textClass: isResolved
                  ? 'text-muted-foreground'
                  : 'text-amber-700 dark:text-amber-400',
              }}
              pulse={!isResolved}
            />
            <span className={cn(chipClass, INCIDENT_IMPACT_CLASS[incident.impact])}>
              {incident.impact === 'none'
                ? INCIDENT_IMPACT_LABEL.none
                : `${INCIDENT_IMPACT_LABEL[incident.impact]} impact`}
            </span>
            {incident.sourceIncidentId ? (
              <span
                className={cn(chipClass, 'border border-border text-muted-foreground')}
                title="Published from a detected incident"
              >
                <Radar className="size-3" />
                Detected
              </span>
            ) : null}
          </div>
          <h3 className="text-sm font-medium break-words text-foreground">{incident.title}</h3>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span>
              Started{' '}
              <time dateTime={incident.startedAt}>{formatter.dateTime(incident.startedAt)}</time>
            </span>
            {incident.resolvedAt ? (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Resolved{' '}
                  <time dateTime={incident.resolvedAt}>
                    {formatter.dateTime(incident.resolvedAt)}
                  </time>
                </span>
              </>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button variant="outline" size="sm" className="gap-2" onClick={onAddUpdate}>
            <Plus className="size-3.5" />
            Post update
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            onClick={onDelete}
            aria-label={`Delete ${incident.title}`}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      </div>

      {latestUpdate ? (
        <div className="border-t border-border px-4 py-3">
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-muted-foreground">
              Latest update
              <span aria-hidden="true"> · </span>
              <span className="text-foreground">{INCIDENT_STATUS_LABEL[latestUpdate.status]}</span>
            </span>
            <time className="text-muted-foreground tabular-nums" dateTime={latestUpdate.createdAt}>
              {formatter.dateTime(latestUpdate.createdAt)}
            </time>
          </div>
          <p className="text-sm leading-relaxed break-words whitespace-pre-wrap text-foreground/90">
            {latestUpdate.body}
          </p>
        </div>
      ) : null}

      {history.length > 0 ? (
        <details className="group border-t border-border">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset [&::-webkit-details-marker]:hidden">
            Update history ({history.length} earlier {history.length === 1 ? 'update' : 'updates'})
            <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" />
          </summary>
          <ol className="mx-4 mb-4 ml-5 border-l border-border">
            {history.map((update) => (
              <li key={update.id} className="relative pb-4 pl-4 last:pb-0">
                <span className="absolute top-1.5 -left-[4.5px] size-2 rounded-full border border-border bg-background" />
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="text-xs font-medium">
                    {INCIDENT_STATUS_LABEL[update.status]}
                  </span>
                  <time
                    className="text-xs text-muted-foreground tabular-nums"
                    dateTime={update.createdAt}
                  >
                    {formatter.dateTime(update.createdAt)}
                  </time>
                </div>
                <p className="mt-0.5 text-sm leading-relaxed break-words whitespace-pre-wrap text-muted-foreground">
                  {update.body}
                </p>
              </li>
            ))}
          </ol>
        </details>
      ) : null}
    </article>
  );
};

export { IncidentCard };

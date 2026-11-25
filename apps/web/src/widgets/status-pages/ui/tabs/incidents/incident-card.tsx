'use client';

import type { StatusPageIncident } from '@/entities/status-page';
import {
  INCIDENT_IMPACT_CLASS,
  INCIDENT_IMPACT_LABEL,
  INCIDENT_STATUS_LABEL,
} from '@/entities/status-page';
import { Badge } from '@statter/ui/components/badge';
import { Button } from '@statter/ui/components/button';
import { ChevronDown, Clock3, MessageSquare, Plus, Radar, Trash2 } from 'lucide-react';
import { useDateFormatter } from '@/shared/lib/date';
import { cn } from '@/shared/lib/utils';

interface IncidentCardProps {
  incident: StatusPageIncident;
  onAddUpdate: () => void;
  onDelete: () => void;
}

const IncidentCard = ({ incident, onAddUpdate, onDelete }: IncidentCardProps) => {
  const formatter = useDateFormatter();
  const updates = [...incident.updates].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const [latestUpdate, ...history] = updates;
  const isResolved = incident.status === 'resolved';

  return (
    <div className="p-2 bg-zinc-50 border border-neutral-200 rounded-xl">
      <article className="overflow-hidden rounded-xl shadow-md shadow-foreground/7.5 bg-background">
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="gap-1.5">
                <span
                  className={cn(
                    'size-1.5 rounded-full',
                    isResolved ? 'bg-emerald-500' : 'bg-amber-500'
                  )}
                />
                {INCIDENT_STATUS_LABEL[incident.status]}
              </Badge>
              <Badge className={cn('border-transparent', INCIDENT_IMPACT_CLASS[incident.impact])}>
                {INCIDENT_IMPACT_LABEL[incident.impact]} impact
              </Badge>
              {incident.sourceIncidentId ? (
                <Badge variant="outline" className="gap-1.5" title="Published from a detected incident">
                  <Radar className="size-3" />
                  Detected
                </Badge>
              ) : null}
            </div>
            <h5 className="break-words text-base font-semibold tracking-tight">{incident.title}</h5>
            <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span className="inline-flex items-center gap-1.5">
                <Clock3 className="size-3.5" />
                Started{' '}
                <time dateTime={incident.startedAt}>
                  {formatter.dateTime(incident.startedAt)}
                </time>
              </span>
              {incident.resolvedAt ? (
                <span>
                  Resolved{' '}
                  <time dateTime={incident.resolvedAt}>
                    {formatter.dateTime(incident.resolvedAt)}
                  </time>
                </span>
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
          <div className="border-t bg-muted/20 px-5 py-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-muted-foreground inline-flex items-center gap-1.5 font-medium">
                <MessageSquare className="size-3.5" />
                Latest update
                <span aria-hidden="true">·</span>
                <span className="text-foreground">
                  {INCIDENT_STATUS_LABEL[latestUpdate.status]}
                </span>
              </span>
              <time className="text-muted-foreground" dateTime={latestUpdate.createdAt}>
                {formatter.dateTime(latestUpdate.createdAt)}
              </time>
            </div>
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
              {latestUpdate.body}
            </p>
          </div>
        ) : null}

        {history.length > 0 ? (
          <details className="group border-t">
            <summary className="text-muted-foreground flex cursor-pointer list-none items-center justify-between gap-2 px-5 py-3 text-xs font-medium hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
              Update history ({history.length} earlier {history.length === 1 ? 'update' : 'updates'}
              )
              <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
            </summary>
            <ol className="mx-5 mb-5 ml-6 border-l">
              {history.map((update) => (
                <li key={update.id} className="relative pb-5 pl-5 last:pb-0">
                  <span className="absolute -left-1.5 top-1.5 size-2.75 rounded-full border bg-background" />
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="text-xs font-medium">
                      {INCIDENT_STATUS_LABEL[update.status]}
                    </span>
                    <time className="text-muted-foreground text-xs" dateTime={update.createdAt}>
                      {formatter.dateTime(update.createdAt)}
                    </time>
                  </div>
                  <p className="text-muted-foreground mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed">
                    {update.body}
                  </p>
                </li>
              ))}
            </ol>
          </details>
        ) : null}
      </article>
    </div>
  );
};

export { IncidentCard };

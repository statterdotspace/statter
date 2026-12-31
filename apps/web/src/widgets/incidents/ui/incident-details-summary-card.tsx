'use client';

import { Timer } from 'lucide-react';
import type { Incident } from '@/entities/incident';
import { cn } from '@/shared/lib/utils';
import { StatusDot } from '@/shared/ui/list-meta';
import { useIncidentDetailsView } from '../model/use-incident-details-view';

interface IncidentDetailsSummaryCardProps {
  incident: Incident;
}

/**
 * The top of the issue view: what broke as the title, one quiet line with
 * phase, severity and elapsed time, and the detected issue as plain content.
 */
const IncidentDetailsSummaryCard = ({ incident }: IncidentDetailsSummaryCardProps) => {
  const view = useIncidentDetailsView(incident);
  const SeverityIcon = view.severityMeta.icon;

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <h1 className="text-2xl leading-tight font-semibold tracking-tight break-words text-foreground">
          {incident.monitor.name}
        </h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <StatusDot meta={view.phaseMeta} pulse={view.phase === 'unacknowledged'} />
          <span
            className={cn(
              'inline-flex items-center gap-1 font-medium',
              view.severityMeta.textClass
            )}
          >
            <SeverityIcon className="size-3.5" aria-hidden />
            {view.severityMeta.label}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <view.TriggerIcon className="size-3.5" aria-hidden />
            {view.triggerLabel}
          </span>
          <span
            className={cn(
              'inline-flex items-center gap-1.5 tabular-nums',
              view.isOpen && view.phaseMeta.textClass
            )}
            title={
              view.resolvedExact
                ? `${view.startedExact} → ${view.resolvedExact}`
                : `Since ${view.startedExact}`
            }
          >
            <Timer className="size-3.5" aria-hidden />
            {view.durationLabel}
          </span>
        </div>
      </div>

      <section className="space-y-1.5">
        <h2 className="text-xs font-medium text-muted-foreground">Detected issue</h2>
        <p
          className={cn(
            'text-sm leading-relaxed whitespace-pre-wrap break-words',
            incident.summary ? 'text-foreground' : 'text-muted-foreground'
          )}
        >
          {incident.summary || 'The monitor reported an unexpected result.'}
        </p>
      </section>
    </div>
  );
};

export { IncidentDetailsSummaryCard };

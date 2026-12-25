'use client';

import { Timer } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@statter/ui/components/tooltip';
import { cn } from '@/shared/lib/utils';
import { CollapsedList, RelativeTime, StatusDot, UserBadge } from '@/shared/ui/list-meta';
import type { IncidentRowView } from '../model/use-incident-row-view';

/** Pulses only while nobody has picked the incident up. */
const IncidentPhaseIndicator = ({ view }: { view: IncidentRowView }) => (
  <StatusDot meta={view.phaseMeta} pulse={view.phase === 'unacknowledged'} />
);

const IncidentSeverityIndicator = ({ view }: { view: IncidentRowView }) => {
  const Icon = view.severityMeta.icon;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap tabular-nums',
        view.severityMeta.textClass
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {view.severityMeta.label}
    </span>
  );
};

const IncidentTrigger = ({ view }: { view: IncidentRowView }) => (
  <span className="inline-flex items-center gap-1.5 text-xs whitespace-nowrap text-muted-foreground">
    <view.TriggerIcon className="size-3.5" aria-hidden />
    {view.triggerLabel}
  </span>
);

const IncidentRegions = ({ view, className }: { view: IncidentRowView; className?: string }) => (
  <CollapsedList items={view.regions} className={className} />
);

const IncidentOwner = ({ view }: { view: IncidentRowView }) => (
  <UserBadge user={view.owner} emptyLabel="Unassigned" />
);

const IncidentStartedAt = ({ view }: { view: IncidentRowView }) => (
  <RelativeTime relative={view.startedRelative} exact={view.startedExact} />
);

/** Elapsed time; an open incident keeps the timer coloured with its phase. */
const IncidentDuration = ({ view, className }: { view: IncidentRowView; className?: string }) => (
  <Tooltip>
    <TooltipTrigger
      render={
        <span
          className={cn(
            'inline-flex cursor-default items-center gap-1.5 px-2.5 text-xs whitespace-nowrap tabular-nums',
            view.isOpen ? view.phaseMeta.textClass : 'text-muted-foreground',
            className
          )}
        />
      }
    >
      <Timer className="size-3.5" aria-hidden />
      {view.durationLabel}
    </TooltipTrigger>
    <TooltipContent side="top">
      {view.resolvedExact
        ? `${view.startedExact} → ${view.resolvedExact}`
        : `Since ${view.startedExact}`}
    </TooltipContent>
  </Tooltip>
);

export {
  IncidentDuration,
  IncidentOwner,
  IncidentPhaseIndicator,
  IncidentRegions,
  IncidentSeverityIndicator,
  IncidentStartedAt,
  IncidentTrigger,
};

'use client';

import { Megaphone } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@statter/ui/components/tooltip';
import { cn } from '@/shared/lib/utils';
import { CollapsedList, RelativeTime, StatusDot, UserBadge } from '@/shared/ui/list-meta';
import type { MaintenanceWindowRowView } from '../model/use-maintenance-window-row-view';

/** Pulses only while the window is muting alerts. */
const MaintenancePhaseIndicator = ({ view }: { view: MaintenanceWindowRowView }) => (
  <StatusDot meta={view.phaseMeta} pulse={view.isActive} />
);

const MaintenanceRecurrence = ({ view }: { view: MaintenanceWindowRowView }) => (
  <span className="inline-flex items-center gap-1.5 text-xs whitespace-nowrap text-muted-foreground">
    <view.RecurrenceIcon className="size-3.5" aria-hidden />
    {view.recurrenceLabel}
  </span>
);

/** The window itself, with how far away it is underneath and the exact range on hover. */
const MaintenanceSchedule = ({
  view,
  inline = false,
}: {
  view: MaintenanceWindowRowView;
  inline?: boolean;
}) => (
  <Tooltip>
    <TooltipTrigger
      render={
        <span
          className={cn(
            'min-w-0 cursor-default',
            inline ? 'inline-flex items-center gap-1.5' : 'flex flex-col'
          )}
        />
      }
    >
      <span className="truncate text-xs text-foreground/80 tabular-nums">{view.schedule}</span>
      <span
        className={cn(
          'truncate text-[11px]',
          view.isActive ? 'text-primary' : 'text-muted-foreground'
        )}
      >
        {inline ? '· ' : null}
        {view.timing}
      </span>
    </TooltipTrigger>
    <TooltipContent side="top">{view.timingExact}</TooltipContent>
  </Tooltip>
);

const MaintenanceScope = ({
  view,
  className,
}: {
  view: MaintenanceWindowRowView;
  className?: string;
}) => <CollapsedList items={view.scope} className={className} />;

const MaintenanceStatusPages = ({ view }: { view: MaintenanceWindowRowView }) => (
  <span className="inline-flex items-center gap-1.5 text-xs whitespace-nowrap text-muted-foreground">
    <Megaphone className="size-3.5" aria-hidden />
    {view.statusPagesLabel}
  </span>
);

const MaintenanceCreator = ({ view }: { view: MaintenanceWindowRowView }) => (
  <UserBadge user={view.creator} />
);

const MaintenanceCreatedAt = ({ view }: { view: MaintenanceWindowRowView }) => (
  <RelativeTime relative={view.createdRelative} exact={view.createdExact} />
);

export {
  MaintenanceCreatedAt,
  MaintenanceCreator,
  MaintenancePhaseIndicator,
  MaintenanceRecurrence,
  MaintenanceSchedule,
  MaintenanceScope,
  MaintenanceStatusPages,
};

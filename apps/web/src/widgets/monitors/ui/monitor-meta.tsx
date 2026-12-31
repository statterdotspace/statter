'use client';

import { cn } from '@/shared/lib/utils';
import { CollapsedList, RelativeTime, StatusDot, UserBadge } from '@/shared/ui/list-meta';
import type { MonitorRowView, UptimeTone } from '../model/use-monitor-row-view';

const MonitorStatusIndicator = ({ view }: { view: MonitorRowView }) => (
  <StatusDot meta={view.healthMeta} pulse={view.health === 'down'} />
);

const MonitorTagList = ({ view, className }: { view: MonitorRowView; className?: string }) => (
  <CollapsedList items={view.tags} className={className} />
);

const MonitorCreator = ({ view, showName }: { view: MonitorRowView; showName?: boolean }) => (
  <UserBadge user={view.creator} showName={showName} />
);

const uptimeTextClass: Record<UptimeTone, string> = {
  good: 'text-foreground/80',
  warn: 'text-amber-700 dark:text-amber-400',
  bad: 'text-destructive',
};

const uptimeBarClass: Record<UptimeTone, string> = {
  good: 'bg-emerald-500',
  warn: 'bg-amber-500',
  bad: 'bg-destructive',
};

/**
 * 30-day uptime as a number and a thin meter. The meter spans 95–100 %, the
 * range where the difference matters; anything below reads as empty.
 */
const MonitorUptime = ({ view }: { view: MonitorRowView }) => {
  if (!view.uptime) return <span className="text-muted-foreground">—</span>;
  const fill = Math.min(100, Math.max(4, ((view.uptime.pct - 95) / 5) * 100));

  return (
    <span className="inline-flex items-center justify-end gap-2">
      <span aria-hidden className="h-1 w-10 overflow-hidden rounded-full bg-muted">
        <span
          className={cn('block h-full rounded-full', uptimeBarClass[view.uptime.tone])}
          style={{ width: `${fill}%` }}
        />
      </span>
      <span className={cn('text-xs tabular-nums', uptimeTextClass[view.uptime.tone])}>
        {view.uptime.pct}%
      </span>
    </span>
  );
};

const MonitorCreatedAt = ({ view }: { view: MonitorRowView }) => (
  <RelativeTime relative={view.createdRelative} exact={view.createdExact} />
);

/** How often the monitor runs, as "every 1m"; the unit is what scans. */
const MonitorInterval = ({ view, className }: { view: MonitorRowView; className?: string }) => (
  <span className={cn('whitespace-nowrap tabular-nums', className)} title="Check interval">
    {view.intervalLabel}
  </span>
);

/** When the latest result came in; a monitor that never ran shows a dash. */
const MonitorLastCheck = ({ view, className }: { view: MonitorRowView; className?: string }) =>
  view.lastCheck ? (
    <RelativeTime
      relative={view.lastCheck.relative}
      exact={view.lastCheck.exact}
      className={className}
    />
  ) : (
    <span className={cn('text-muted-foreground', className)}>—</span>
  );

export {
  MonitorCreatedAt,
  MonitorCreator,
  MonitorInterval,
  MonitorLastCheck,
  MonitorStatusIndicator,
  MonitorTagList,
  MonitorUptime,
};

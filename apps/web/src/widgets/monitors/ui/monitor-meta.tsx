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

const MonitorCreator = ({ view }: { view: MonitorRowView }) => <UserBadge user={view.creator} />;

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

export { MonitorCreatedAt, MonitorCreator, MonitorStatusIndicator, MonitorTagList, MonitorUptime };

'use client';

import { Avatar, AvatarFallback, AvatarImage } from '@statter/ui/components/avatar';
import { Tooltip, TooltipContent, TooltipTrigger } from '@statter/ui/components/tooltip';
import { cn } from '@/shared/lib/utils';
import type { MonitorRowView, UptimeTone } from '../model/use-monitor-row-view';

/** Dot + word instead of a filled pill; only a failing monitor gets colour on its text. */
const MonitorStatusIndicator = ({ view }: { view: MonitorRowView }) => (
  <span
    className={cn(
      'inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap',
      view.healthMeta.textClass
    )}
  >
    <span className="relative flex size-2 shrink-0">
      {view.health === 'down' ? (
        <span
          aria-hidden
          className={cn(
            'absolute inset-0 rounded-full opacity-60 motion-safe:animate-ping',
            view.healthMeta.dotClass
          )}
        />
      ) : null}
      <span aria-hidden className={cn('relative size-2 rounded-full', view.healthMeta.dotClass)} />
    </span>
    {view.healthMeta.label}
  </span>
);

const tagClass =
  'inline-flex h-5 max-w-28 shrink-0 items-center truncate rounded-md border border-border bg-muted/60 px-1.5 text-[11px] leading-none text-muted-foreground';

/** At most two tags on one line; the rest collapse into "+N" with a tooltip. */
const MonitorTagList = ({ view, className }: { view: MonitorRowView; className?: string }) => {
  if (view.visibleTags.length === 0) {
    return <span className="text-muted-foreground">—</span>;
  }

  return (
    <span className={cn('flex min-w-0 items-center gap-1 overflow-hidden', className)}>
      {view.visibleTags.map((tag) => (
        <span key={tag} className={tagClass} title={tag}>
          <span className="truncate">{tag}</span>
        </span>
      ))}
      {view.hiddenTags.length > 0 ? (
        <Tooltip>
          <TooltipTrigger render={<span className={cn(tagClass, 'cursor-default tabular-nums')} />}>
            +{view.hiddenTags.length}
          </TooltipTrigger>
          <TooltipContent side="top" className="flex-wrap">
            {view.hiddenTags.join(', ')}
          </TooltipContent>
        </Tooltip>
      ) : null}
    </span>
  );
};

/** Avatar plus name; the email sits in a tooltip. */
const MonitorCreator = ({ view }: { view: MonitorRowView }) => {
  if (!view.creator) return <span className="text-muted-foreground">—</span>;

  return (
    <Tooltip>
      <TooltipTrigger
        render={<span className="inline-flex min-w-0 max-w-40 cursor-default items-center gap-2" />}
      >
        <Avatar size="sm" className="size-5">
          {view.creator.avatarUrl ? <AvatarImage src={view.creator.avatarUrl} alt="" /> : null}
          <AvatarFallback className="text-[10px] font-medium">
            {view.creator.initials}
          </AvatarFallback>
        </Avatar>
        <span className="truncate text-sm text-foreground/80">{view.creator.name}</span>
      </TooltipTrigger>
      <TooltipContent side="top">{view.creator.email}</TooltipContent>
    </Tooltip>
  );
};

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

/** "3 days ago", with the full timestamp in the user's zone on hover. */
const MonitorCreatedAt = ({ view }: { view: MonitorRowView }) => (
  <Tooltip>
    <TooltipTrigger render={<span className="cursor-default whitespace-nowrap tabular-nums" />}>
      {view.createdRelative}
    </TooltipTrigger>
    <TooltipContent side="top">{view.createdExact}</TooltipContent>
  </Tooltip>
);

export { MonitorCreatedAt, MonitorCreator, MonitorStatusIndicator, MonitorTagList, MonitorUptime };

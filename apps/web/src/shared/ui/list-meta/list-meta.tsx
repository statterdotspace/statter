'use client';

import { Avatar, AvatarFallback, AvatarImage } from '@statter/ui/components/avatar';
import { Tooltip, TooltipContent, TooltipTrigger } from '@statter/ui/components/tooltip';
import { cn } from '@/shared/lib/utils';

/**
 * The small pieces every list row and card is built from (monitors, incidents,
 * maintenance): a status dot, a collapsed chip list, a person and a relative
 * time. They only render what they are given — each widget derives the values
 * in its own `use-*-row-view` hook.
 */

export interface StatusDotMeta {
  label: string;
  dotClass: string;
  textClass: string;
}

/** Dot + word instead of a filled pill; `pulse` rings the dot for what needs attention. */
const StatusDot = ({
  meta,
  pulse = false,
  className,
}: {
  meta: StatusDotMeta;
  pulse?: boolean;
  className?: string;
}) => (
  <span
    className={cn(
      'inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap',
      meta.textClass,
      className
    )}
  >
    <span className="relative flex size-2 shrink-0">
      {pulse ? (
        <span
          aria-hidden
          className={cn(
            'absolute inset-0 rounded-full opacity-60 motion-safe:animate-ping',
            meta.dotClass
          )}
        />
      ) : null}
      <span aria-hidden className={cn('relative size-2 rounded-full', meta.dotClass)} />
    </span>
    {meta.label}
  </span>
);

const chipClass =
  'inline-flex h-5 max-w-28 shrink-0 items-center truncate rounded-md border border-border bg-muted/60 px-1.5 text-[11px] leading-none text-muted-foreground';

/** At most `visible` chips on one line; the rest collapse into "+N" with a tooltip. */
const CollapsedList = ({
  items,
  visible = 2,
  className,
}: {
  items: string[];
  visible?: number;
  className?: string;
}) => {
  if (items.length === 0) {
    return <span className="text-muted-foreground">—</span>;
  }

  const shown = items.slice(0, visible);
  const hidden = items.slice(visible);

  return (
    <span className={cn('flex min-w-0 items-center gap-1 overflow-hidden', className)}>
      {shown.map((item) => (
        <span key={item} className={chipClass} title={item}>
          <span className="truncate">{item}</span>
        </span>
      ))}
      {hidden.length > 0 ? (
        <Tooltip>
          <TooltipTrigger
            render={<span className={cn(chipClass, 'cursor-default tabular-nums')} />}
          >
            +{hidden.length}
          </TooltipTrigger>
          <TooltipContent side="top" className="flex-wrap">
            {hidden.join(', ')}
          </TooltipContent>
        </Tooltip>
      ) : null}
    </span>
  );
};

export interface UserBadgeValue {
  name: string;
  initials: string;
  email: string;
  avatarUrl: string | null;
}

/** Avatar plus name; the email sits in a tooltip. Without the name the tooltip carries both. */
const UserBadge = ({
  user,
  emptyLabel = '—',
  showName = true,
}: {
  user: UserBadgeValue | null;
  emptyLabel?: string;
  showName?: boolean;
}) => {
  if (!user) return <span className="text-muted-foreground">{emptyLabel}</span>;

  return (
    <Tooltip>
      <TooltipTrigger
        render={<span className="inline-flex min-w-0 max-w-40 cursor-default items-center gap-2" />}
      >
        <Avatar size="sm" className="size-5">
          {user.avatarUrl ? <AvatarImage src={user.avatarUrl} alt="" /> : null}
          <AvatarFallback className="text-[10px] font-medium">{user.initials}</AvatarFallback>
        </Avatar>
        {showName ? <span className="truncate text-sm text-foreground/80">{user.name}</span> : null}
      </TooltipTrigger>
      <TooltipContent side="top">
        {showName ? user.email : `${user.name} · ${user.email}`}
      </TooltipContent>
    </Tooltip>
  );
};

/** "3 days ago", with the full timestamp in the user's zone on hover. */
const RelativeTime = ({
  relative,
  exact,
  className,
}: {
  relative: string;
  exact: string;
  className?: string;
}) => (
  <Tooltip>
    <TooltipTrigger
      render={<span className={cn('cursor-default whitespace-nowrap tabular-nums', className)} />}
    >
      {relative}
    </TooltipTrigger>
    <TooltipContent side="top">{exact}</TooltipContent>
  </Tooltip>
);

export { CollapsedList, RelativeTime, StatusDot, UserBadge };

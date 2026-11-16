'use client';

import Link from 'next/link';
import { Activity, CalendarDays, Globe, Link2, Tag as TagIcon, UserRound } from 'lucide-react';
import type { Monitor } from '@/entities';
import { useDateFormatter } from '@/shared/lib/date';
import { Badge } from '@statter/ui/components/badge';
import { Checkbox } from '@statter/ui/components/checkbox';
import { monitorStatusClass } from '@/entities/monitor';
import { MonitorActionsMenu } from './monitor-actions-menu';
import { cn } from '@/shared/lib/utils';

interface MonitorListItemProps {
  monitor: Monitor;
  workspaceSlug: string;
  displayProperties: string[];
  isSelected: boolean;
  onToggleSelect: (monitorId: string, checked: boolean) => void;
  onEdit: (monitor: Monitor) => void;
  onDelete: (monitor: Monitor) => void;
}

const MonitorListItem = ({
  monitor,
  workspaceSlug,
  displayProperties,
  isSelected,
  onToggleSelect,
  onEdit,
  onDelete,
}: MonitorListItemProps) => {
  const formatter = useDateFormatter();
  const has = (property: string) => displayProperties.includes(property);
  const showLocation = has('region') || has('type');
  const locationLabel = [has('region') ? (monitor.regions ?? []).map((region) => region.toUpperCase()).join(', ') : null, has('type') ? monitor.type.toUpperCase() : null]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="rounded-xl border border-border bg-muted p-2">
      <article className="group bg-background flex items-start gap-3 rounded-xl shadow-md shadow-foreground/7.5 px-4 py-3 transition-colors">
        <div className="mt-0.5 relative flex size-11 shrink-0 items-center justify-center">
          <div
            className={cn(
              'pointer-events-none absolute flex size-11 items-center justify-center rounded-full border border-border text-muted-foreground transition-opacity',
              isSelected ? 'opacity-0' : 'opacity-100 group-hover:opacity-0',
              !has('icon') && 'border-dashed text-transparent'
            )}
          >
            <Activity className="size-5" />
          </div>
          <Checkbox
            aria-label={`Select ${monitor.name}`}
            checked={isSelected}
            onCheckedChange={(checked) => onToggleSelect(monitor.id, checked === true)}
            className={cn(
              'size-11 rounded-full border-border bg-transparent transition-opacity data-checked:border-foreground data-checked:bg-foreground data-checked:text-background [&_[data-slot=checkbox-indicator]>svg]:size-5',
              isSelected
                ? 'pointer-events-auto opacity-100'
                : 'pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100'
            )}
          />
        </div>

        <Link
          href={`/${workspaceSlug}/monitors/${monitor.id}`}
          className="min-w-0 flex-1 space-y-1.5 px-1 py-0.5"
        >
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-md font-semibold leading-none text-foreground transition-colors hover:text-primary">
              {monitor.name}
            </p>
            {has('status') ? (
              <span
                className={`rounded-full border px-2 py-0.5 text-xs font-medium ${monitorStatusClass[monitor.status]}`}
              >
                {monitor.status}
              </span>
            ) : null}
            {has('analytics') && monitor.uptime30dPct !== null ? (
              <span className="text-xs tabular-nums text-muted-foreground">
                {monitor.uptime30dPct}% uptime
              </span>
            ) : null}
            {has('tags') && monitor.tags.length > 0 ? (
              <span className="flex flex-wrap items-center gap-1">
                {monitor.tags.slice(0, 3).map((tag) => (
                  <Badge key={tag} variant="secondary" className="gap-1 font-normal">
                    <TagIcon className="size-2.5" />
                    {tag}
                  </Badge>
                ))}
                {monitor.tags.length > 3 ? (
                  <span className="text-xs text-muted-foreground">+{monitor.tags.length - 3}</span>
                ) : null}
              </span>
            ) : null}
          </div>

          {has('url') || showLocation || has('createdAt') || has('user') ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
              {has('url') ? (
                <span className="inline-flex items-center gap-1.5">
                  <Link2 className="size-3.5" />
                  <span className="max-w-[420px] truncate">{monitor.url}</span>
                </span>
              ) : null}
              {showLocation ? (
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="size-3.5" />
                  {locationLabel}
                </span>
              ) : null}
              {has('createdAt') ? (
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <CalendarDays className="size-3.5" />
                  {formatter.mediumDate(monitor.createdAt)}
                </span>
              ) : null}
              {has('user') && monitor.createdById ? (
                <span className="inline-flex items-center gap-1.5">
                  <UserRound className="size-3.5" />
                  Creator
                </span>
              ) : null}
            </div>
          ) : null}
        </Link>

        <MonitorActionsMenu onEdit={() => onEdit(monitor)} onDelete={() => onDelete(monitor)} />
      </article>
    </div>
  );
};

export { MonitorListItem };

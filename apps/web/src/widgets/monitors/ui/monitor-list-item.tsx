'use client';

import Link from 'next/link';
import { CalendarDays, Globe, Link2 } from 'lucide-react';
import type { Monitor } from '@/entities';
import { MonitorTypeIcon } from '@/entities/monitor';
import { Checkbox } from '@statter/ui/components/checkbox';
import { useMonitorRowView } from '../model/use-monitor-row-view';
import { MonitorActionsMenu } from './monitor-actions-menu';
import {
  MonitorCreatedAt,
  MonitorCreator,
  MonitorStatusIndicator,
  MonitorTagList,
  MonitorUptime,
} from './monitor-meta';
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
  const view = useMonitorRowView(monitor);
  const has = (property: string) => displayProperties.includes(property);
  const showLocation = has('region') || has('type');
  const locationLabel = [
    has('region') ? view.regionsLabel : null,
    has('type') ? view.typeLabel : null,
  ]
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
              view.isAlarming && 'border-destructive/30 text-destructive',
              !has('icon') && 'border-dashed text-transparent'
            )}
            title={view.typeLabel}
          >
            <MonitorTypeIcon type={monitor.type} className="size-5" />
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
          <div className="flex min-w-0 items-center gap-3">
            <p className="min-w-0 truncate text-md font-semibold leading-none text-foreground transition-colors hover:text-primary">
              {monitor.name}
            </p>
            {has('status') ? <MonitorStatusIndicator view={view} /> : null}
            {has('analytics') ? <MonitorUptime view={view} /> : null}
            {has('tags') && monitor.tags.length > 0 ? (
              <MonitorTagList view={view} className="ml-auto shrink" />
            ) : null}
          </div>

          {has('url') || showLocation || has('createdAt') || has('user') ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
              {has('url') ? (
                <span className="inline-flex items-center gap-1.5">
                  <Link2 className="size-3.5" />
                  <span className="max-w-[420px] truncate">{view.target || '—'}</span>
                </span>
              ) : null}
              {showLocation ? (
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="size-3.5" />
                  {locationLabel}
                </span>
              ) : null}
              {has('createdAt') ? (
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="size-3.5" />
                  <MonitorCreatedAt view={view} />
                </span>
              ) : null}
              {has('user') && view.creator ? <MonitorCreator view={view} /> : null}
            </div>
          ) : null}
        </Link>

        <MonitorActionsMenu onEdit={() => onEdit(monitor)} onDelete={() => onDelete(monitor)} />
      </article>
    </div>
  );
};

export { MonitorListItem };

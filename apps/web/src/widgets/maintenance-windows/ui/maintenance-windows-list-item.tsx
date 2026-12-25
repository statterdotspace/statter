'use client';

import { CalendarClock, Layers } from 'lucide-react';
import type { MaintenanceWindow } from '@/entities/maintenance-window';
import { cn } from '@/shared/lib/utils';
import { useMaintenanceWindowRowView } from '../model/use-maintenance-window-row-view';
import { MaintenanceWindowActionsMenu } from './maintenance-window-actions-menu';
import {
  MaintenanceCreatedAt,
  MaintenanceCreator,
  MaintenancePhaseIndicator,
  MaintenanceRecurrence,
  MaintenanceSchedule,
  MaintenanceScope,
  MaintenanceStatusPages,
} from './maintenance-window-meta';

interface MaintenanceWindowsListItemProps {
  window: MaintenanceWindow;
  displayProperties: string[];
  isDeleting: boolean;
  onEdit: (window: MaintenanceWindow) => void;
  onDelete: (id: string) => void;
}

const MaintenanceWindowsListItem = ({
  window,
  displayProperties,
  isDeleting,
  onEdit,
  onDelete,
}: MaintenanceWindowsListItemProps) => {
  const view = useMaintenanceWindowRowView(window);
  const has = (property: string) => displayProperties.includes(property);
  const PhaseIcon = view.phaseMeta.icon;

  return (
    <li
      className={cn(
        'h-full rounded-xl border border-border bg-muted p-2',
        view.isActive && 'border-primary/30 bg-primary/[0.04]'
      )}
    >
      <article
        className={cn(
          'flex h-full flex-col gap-3 rounded-lg bg-background p-4 shadow-md shadow-foreground/7.5',
          view.isCompleted && 'opacity-75'
        )}
      >
        <div className="flex items-center gap-2">
          {has('icon') ? (
            <span
              className={cn(
                'flex size-7 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground',
                view.isActive && 'border-primary/30 text-primary'
              )}
              title={view.phaseMeta.label}
            >
              <PhaseIcon className="size-3.5" aria-hidden />
            </span>
          ) : null}
          {has('status') ? <MaintenancePhaseIndicator view={view} /> : null}
          {has('recurrence') ? <MaintenanceRecurrence view={view} /> : null}
          <div className="ml-auto">
            <MaintenanceWindowActionsMenu
              isDeleting={isDeleting}
              onEdit={() => onEdit(window)}
              onDelete={() => onDelete(window.id)}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => onEdit(window)}
          className="flex min-w-0 flex-col gap-1 text-left"
        >
          <h3 className="truncate text-sm font-semibold text-foreground transition-colors hover:text-primary">
            {window.name}
          </h3>
          {has('description') && window.description ? (
            <p className="line-clamp-2 text-xs text-muted-foreground">{window.description}</p>
          ) : null}
        </button>

        {has('schedule') ? (
          <div className="flex items-start gap-2 rounded-lg bg-muted/50 px-3 py-2">
            <CalendarClock className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
            <MaintenanceSchedule view={view} />
          </div>
        ) : null}

        {has('statusPages') || has('createdAt') ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {has('statusPages') ? <MaintenanceStatusPages view={view} /> : null}
            {has('createdAt') ? <MaintenanceCreatedAt view={view} /> : null}
          </div>
        ) : null}

        {has('scope') || has('user') ? (
          <div className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-3">
            {has('scope') ? (
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <Layers className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                <MaintenanceScope view={view} />
              </span>
            ) : (
              <span />
            )}
            {has('user') && view.creator ? <MaintenanceCreator view={view} showName={false} /> : null}
          </div>
        ) : null}
      </article>
    </li>
  );
};

export { MaintenanceWindowsListItem };

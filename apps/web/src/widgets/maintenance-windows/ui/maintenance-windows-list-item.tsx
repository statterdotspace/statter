'use client';

import { CalendarDays, Layers } from 'lucide-react';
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
        'rounded-xl border border-border bg-muted p-2',
        view.isActive && 'border-primary/30 bg-primary/[0.04]'
      )}
    >
      <article
        className={cn(
          'flex items-start gap-3 rounded-xl bg-background px-4 py-3 shadow-md shadow-foreground/7.5',
          view.isCompleted && 'opacity-80'
        )}
      >
        <div
          className={cn(
            'mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground',
            view.isActive && 'border-primary/30 text-primary',
            !has('icon') && 'border-dashed text-transparent'
          )}
          title={view.phaseMeta.label}
        >
          <PhaseIcon className="size-5" aria-hidden />
        </div>

        <button
          type="button"
          onClick={() => onEdit(window)}
          className="min-w-0 flex-1 space-y-1.5 px-1 py-0.5 text-left"
        >
          <div className="flex min-w-0 items-center gap-3">
            <p className="min-w-0 truncate text-md leading-none font-semibold text-foreground transition-colors hover:text-primary">
              {window.name}
            </p>
            {has('status') ? <MaintenancePhaseIndicator view={view} /> : null}
            {has('recurrence') ? <MaintenanceRecurrence view={view} /> : null}
            {has('scope') ? (
              <span className="ml-auto inline-flex min-w-0 shrink items-center gap-1.5">
                <Layers className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                <MaintenanceScope view={view} />
              </span>
            ) : null}
          </div>

          {has('description') && window.description ? (
            <p className="truncate text-sm text-muted-foreground">{window.description}</p>
          ) : null}

          {has('schedule') || has('statusPages') || has('createdAt') || has('user') ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
              {has('schedule') ? <MaintenanceSchedule view={view} inline /> : null}
              {has('statusPages') ? <MaintenanceStatusPages view={view} /> : null}
              {has('createdAt') ? (
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="size-3.5" />
                  <MaintenanceCreatedAt view={view} />
                </span>
              ) : null}
              {has('user') && view.creator ? <MaintenanceCreator view={view} /> : null}
            </div>
          ) : null}
        </button>

        <MaintenanceWindowActionsMenu
          isDeleting={isDeleting}
          onEdit={() => onEdit(window)}
          onDelete={() => onDelete(window.id)}
        />
      </article>
    </li>
  );
};

export { MaintenanceWindowsListItem };

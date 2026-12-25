'use client';

import type { MaintenanceWindow } from '@/entities/maintenance-window';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@statter/ui/components/table';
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

interface MaintenanceWindowsTableProps {
  windows: MaintenanceWindow[];
  displayProperties: string[];
  isDeleting: boolean;
  onEdit: (window: MaintenanceWindow) => void;
  onDelete: (id: string) => void;
}

interface MaintenanceWindowsTableRowProps
  extends Omit<MaintenanceWindowsTableProps, 'windows' | 'displayProperties'> {
  window: MaintenanceWindow;
  has: (property: string) => boolean;
}

const MaintenanceWindowsTableRow = ({
  window,
  has,
  isDeleting,
  onEdit,
  onDelete,
}: MaintenanceWindowsTableRowProps) => {
  const view = useMaintenanceWindowRowView(window);
  const PhaseIcon = view.phaseMeta.icon;

  return (
    <TableRow
      className={cn(
        'h-14',
        view.isActive && 'bg-primary/[0.03] hover:bg-primary/[0.06]',
        view.isCompleted && 'text-muted-foreground'
      )}
    >
      <TableCell
        className={cn(
          'relative max-w-[320px]',
          view.isActive &&
            'before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-primary'
        )}
      >
        <button
          type="button"
          onClick={() => onEdit(window)}
          className="group/name flex min-w-0 items-center gap-2.5 text-left"
        >
          {has('icon') ? (
            <span
              className={cn(
                'flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground',
                view.isActive && 'border-primary/30 text-primary'
              )}
              title={view.phaseMeta.label}
            >
              <PhaseIcon className="size-3.5" aria-hidden />
            </span>
          ) : null}
          <span className="flex min-w-0 flex-col">
            <span
              className={cn(
                'truncate font-medium transition-colors group-hover/name:text-primary',
                view.isCompleted ? 'text-foreground/70' : 'text-foreground'
              )}
            >
              {window.name}
            </span>
            {has('description') && window.description ? (
              <span className="truncate text-xs text-muted-foreground">{window.description}</span>
            ) : null}
          </span>
        </button>
      </TableCell>
      {has('status') ? (
        <TableCell>
          <MaintenancePhaseIndicator view={view} />
        </TableCell>
      ) : null}
      {has('schedule') ? (
        <TableCell className="max-w-[260px]">
          <MaintenanceSchedule view={view} />
        </TableCell>
      ) : null}
      {has('recurrence') ? (
        <TableCell>
          <MaintenanceRecurrence view={view} />
        </TableCell>
      ) : null}
      {has('scope') ? (
        <TableCell className="max-w-[200px]">
          <MaintenanceScope view={view} />
        </TableCell>
      ) : null}
      {has('statusPages') ? (
        <TableCell>
          <MaintenanceStatusPages view={view} />
        </TableCell>
      ) : null}
      {has('createdAt') ? (
        <TableCell className="text-xs text-muted-foreground">
          <MaintenanceCreatedAt view={view} />
        </TableCell>
      ) : null}
      {has('user') ? (
        <TableCell>
          <MaintenanceCreator view={view} />
        </TableCell>
      ) : null}
      <TableCell>
        <MaintenanceWindowActionsMenu
          isDeleting={isDeleting}
          onEdit={() => onEdit(window)}
          onDelete={() => onDelete(window.id)}
        />
      </TableCell>
    </TableRow>
  );
};

const MaintenanceWindowsTable = ({
  windows,
  displayProperties,
  ...rowProps
}: MaintenanceWindowsTableProps) => {
  const has = (property: string) => displayProperties.includes(property);

  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-background">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/50">
            <TableHead>Name</TableHead>
            {has('status') ? <TableHead>Status</TableHead> : null}
            {has('schedule') ? <TableHead>Schedule</TableHead> : null}
            {has('recurrence') ? <TableHead>Recurrence</TableHead> : null}
            {has('scope') ? <TableHead>Monitors</TableHead> : null}
            {has('statusPages') ? <TableHead>Status pages</TableHead> : null}
            {has('createdAt') ? <TableHead>Created</TableHead> : null}
            {has('user') ? <TableHead>Creator</TableHead> : null}
            <TableHead className="w-10" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {windows.map((window) => (
            <MaintenanceWindowsTableRow key={window.id} window={window} has={has} {...rowProps} />
          ))}
        </TableBody>
      </Table>
    </div>
  );
};

export { MaintenanceWindowsTable };

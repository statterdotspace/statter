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
        'group/row h-11 hover:bg-muted/40',
        view.isCompleted && 'text-muted-foreground'
      )}
    >
      <TableCell
        className={cn(
          'relative max-w-[360px] py-1.5',
          view.isActive &&
            'before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-primary'
        )}
      >
        <button
          type="button"
          onClick={() => onEdit(window)}
          className="group/name flex min-w-0 items-center gap-2 text-left"
        >
          {has('icon') ? (
            <span
              className={cn('flex shrink-0 text-muted-foreground', view.isActive && 'text-primary')}
              title={view.phaseMeta.label}
            >
              <PhaseIcon className="size-3.5" aria-hidden />
            </span>
          ) : null}
          <span
            className={cn(
              'shrink-0 truncate font-medium transition-colors group-hover/name:text-primary',
              view.isCompleted ? 'text-foreground/70' : 'text-foreground'
            )}
          >
            {window.name}
          </span>
          {has('description') && window.description ? (
            <span
              className="min-w-0 truncate text-xs text-muted-foreground"
              title={window.description}
            >
              {window.description}
            </span>
          ) : null}
        </button>
      </TableCell>
      {has('status') ? (
        <TableCell className="py-1.5">
          <MaintenancePhaseIndicator view={view} />
        </TableCell>
      ) : null}
      {has('schedule') ? (
        <TableCell className="max-w-[260px] py-1.5">
          <MaintenanceSchedule view={view} />
        </TableCell>
      ) : null}
      {has('recurrence') ? (
        <TableCell className="py-1.5">
          <MaintenanceRecurrence view={view} />
        </TableCell>
      ) : null}
      {has('scope') ? (
        <TableCell className="max-w-[200px] py-1.5">
          <MaintenanceScope view={view} />
        </TableCell>
      ) : null}
      {has('statusPages') ? (
        <TableCell className="py-1.5">
          <MaintenanceStatusPages view={view} />
        </TableCell>
      ) : null}
      {has('createdAt') ? (
        <TableCell className="py-1.5 text-xs text-muted-foreground">
          <MaintenanceCreatedAt view={view} />
        </TableCell>
      ) : null}
      {has('user') ? (
        <TableCell className="py-1.5">
          <MaintenanceCreator view={view} showName={false} />
        </TableCell>
      ) : null}
      <TableCell className="w-10 py-1.5 text-right">
        <MaintenanceWindowActionsMenu
          revealOnHover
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
    <div className="overflow-x-auto rounded-lg border border-border bg-background">
      <Table className="text-sm">
        <TableHeader>
          <TableRow className="hover:bg-transparent [&>th]:h-8 [&>th]:text-xs [&>th]:font-medium [&>th]:text-muted-foreground">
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

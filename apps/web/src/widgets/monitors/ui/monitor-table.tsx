'use client';

import Link from 'next/link';
import type { Monitor } from '@/entities';
import { MonitorTypeIcon } from '@/entities/monitor';
import { Checkbox } from '@statter/ui/components/checkbox';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@statter/ui/components/table';
import { cn } from '@/shared/lib/utils';
import { useMonitorRowView } from '../model/use-monitor-row-view';
import { MonitorActionsMenu } from './monitor-actions-menu';
import {
  MonitorCreatedAt,
  MonitorCreator,
  MonitorStatusIndicator,
  MonitorTagList,
  MonitorUptime,
} from './monitor-meta';

interface MonitorTableProps {
  monitors: Monitor[];
  workspaceSlug: string;
  displayProperties: string[];
  selectedMonitorIds: ReadonlySet<string>;
  onToggleSelect: (monitorId: string, checked: boolean) => void;
  onEdit: (monitor: Monitor) => void;
  onDelete: (monitor: Monitor) => void;
}

interface MonitorTableRowProps {
  monitor: Monitor;
  workspaceSlug: string;
  has: (property: string) => boolean;
  isSelected: boolean;
  onToggleSelect: (monitorId: string, checked: boolean) => void;
  onEdit: (monitor: Monitor) => void;
  onDelete: (monitor: Monitor) => void;
}

const MonitorTableRow = ({
  monitor,
  workspaceSlug,
  has,
  isSelected,
  onToggleSelect,
  onEdit,
  onDelete,
}: MonitorTableRowProps) => {
  const view = useMonitorRowView(monitor);

  return (
    <TableRow
      data-checked={isSelected}
      className={cn('h-14', view.isAlarming && 'bg-destructive/[0.03] hover:bg-destructive/[0.06]')}
    >
      <TableCell
        className={cn(
          'relative',
          view.isAlarming &&
            'before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-destructive'
        )}
      >
        <Checkbox
          aria-label={`Select ${monitor.name}`}
          checked={isSelected}
          onCheckedChange={(checked) => onToggleSelect(monitor.id, checked === true)}
        />
      </TableCell>
      <TableCell className="max-w-[320px]">
        <Link
          href={`/${workspaceSlug}/monitors/${monitor.id}`}
          className="group/name flex min-w-0 items-center gap-2.5"
        >
          {has('icon') ? (
            <span
              className={cn(
                'flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground',
                view.isAlarming && 'border-destructive/30 text-destructive'
              )}
              title={view.typeLabel}
            >
              <MonitorTypeIcon type={monitor.type} className="size-3.5" />
            </span>
          ) : null}
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-medium text-foreground transition-colors group-hover/name:text-primary">
              {monitor.name}
            </span>
            {has('url') ? (
              <span className="truncate text-xs text-muted-foreground">{view.target || '—'}</span>
            ) : null}
          </span>
        </Link>
      </TableCell>
      {has('type') ? (
        <TableCell className="whitespace-nowrap text-muted-foreground">{view.typeLabel}</TableCell>
      ) : null}
      {has('region') ? (
        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
          {view.regionsLabel || '—'}
        </TableCell>
      ) : null}
      {has('status') ? (
        <TableCell>
          <MonitorStatusIndicator view={view} />
        </TableCell>
      ) : null}
      {has('tags') ? (
        <TableCell className="max-w-[220px]">
          <MonitorTagList view={view} />
        </TableCell>
      ) : null}
      {has('createdAt') ? (
        <TableCell className="text-xs text-muted-foreground">
          <MonitorCreatedAt view={view} />
        </TableCell>
      ) : null}
      {has('user') ? (
        <TableCell>
          <MonitorCreator view={view} />
        </TableCell>
      ) : null}
      {has('analytics') ? (
        <TableCell className="text-right">
          <MonitorUptime view={view} />
        </TableCell>
      ) : null}
      <TableCell>
        <MonitorActionsMenu onEdit={() => onEdit(monitor)} onDelete={() => onDelete(monitor)} />
      </TableCell>
    </TableRow>
  );
};

const MonitorTable = ({
  monitors,
  workspaceSlug,
  displayProperties,
  selectedMonitorIds,
  onToggleSelect,
  onEdit,
  onDelete,
}: MonitorTableProps) => {
  const has = (property: string) => displayProperties.includes(property);

  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-background">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/50">
            <TableHead className="w-10" />
            <TableHead>Name</TableHead>
            {has('type') ? <TableHead>Type</TableHead> : null}
            {has('region') ? <TableHead>Region</TableHead> : null}
            {has('status') ? <TableHead>Status</TableHead> : null}
            {has('tags') ? <TableHead>Tags</TableHead> : null}
            {has('createdAt') ? <TableHead>Created</TableHead> : null}
            {has('user') ? <TableHead>Creator</TableHead> : null}
            {has('analytics') ? <TableHead className="text-right">Uptime 30d</TableHead> : null}
            <TableHead className="w-10" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {monitors.map((monitor) => (
            <MonitorTableRow
              key={monitor.id}
              monitor={monitor}
              workspaceSlug={workspaceSlug}
              has={has}
              isSelected={selectedMonitorIds.has(monitor.id)}
              onToggleSelect={onToggleSelect}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </TableBody>
      </Table>
    </div>
  );
};

export { MonitorTable };

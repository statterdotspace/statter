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
  MonitorInterval,
  MonitorLastCheck,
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
      className="group/row h-10 hover:bg-muted/40 data-[checked=true]:bg-muted/60"
    >
      <TableCell
        className={cn(
          'relative w-9 py-1.5 pr-0',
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
      <TableCell className="max-w-[320px] py-1.5">
        <Link
          href={`/${workspaceSlug}/monitors/${monitor.id}`}
          className="group/name flex min-w-0 items-center gap-2"
        >
          {has('icon') ? (
            <span
              className={cn(
                'flex shrink-0 text-muted-foreground',
                view.isAlarming && 'text-destructive'
              )}
              title={view.typeLabel}
            >
              <MonitorTypeIcon type={monitor.type} className="size-3.5" />
            </span>
          ) : null}
          <span className="truncate font-medium text-foreground transition-colors group-hover/name:text-primary">
            {monitor.name}
          </span>
          {has('url') ? (
            <span className="min-w-0 truncate text-xs text-muted-foreground">
              {view.target || '—'}
            </span>
          ) : null}
        </Link>
      </TableCell>
      {has('status') ? (
        <TableCell className="py-1.5">
          <MonitorStatusIndicator view={view} />
        </TableCell>
      ) : null}
      {has('type') ? (
        <TableCell className="py-1.5 text-xs whitespace-nowrap text-muted-foreground">
          {view.typeLabel}
        </TableCell>
      ) : null}
      {has('region') ? (
        <TableCell className="max-w-[160px] truncate py-1.5 text-xs text-muted-foreground">
          {view.regionsLabel || '—'}
        </TableCell>
      ) : null}
      {has('tags') ? (
        <TableCell className="max-w-[200px] py-1.5">
          <MonitorTagList view={view} />
        </TableCell>
      ) : null}
      {has('analytics') ? (
        <TableCell className="py-1.5 text-right">
          <MonitorUptime view={view} />
        </TableCell>
      ) : null}
      <TableCell className="py-1.5 text-xs text-muted-foreground">
        <MonitorInterval view={view} />
      </TableCell>
      <TableCell className="py-1.5 text-xs text-muted-foreground">
        <MonitorLastCheck view={view} />
      </TableCell>
      {has('createdAt') ? (
        <TableCell className="py-1.5 text-xs text-muted-foreground">
          <MonitorCreatedAt view={view} />
        </TableCell>
      ) : null}
      {has('user') ? (
        <TableCell className="py-1.5">
          <MonitorCreator view={view} showName={false} />
        </TableCell>
      ) : null}
      <TableCell className="w-10 py-1.5 text-right">
        <MonitorActionsMenu
          revealOnHover
          onEdit={() => onEdit(monitor)}
          onDelete={() => onDelete(monitor)}
        />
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
    <div className="overflow-x-auto rounded-lg border border-border bg-background">
      <Table className="text-sm">
        <TableHeader>
          <TableRow className="hover:bg-transparent [&>th]:h-8 [&>th]:text-xs [&>th]:font-medium [&>th]:text-muted-foreground">
            <TableHead className="w-9 pr-0" />
            <TableHead>Name</TableHead>
            {has('status') ? <TableHead>Status</TableHead> : null}
            {has('type') ? <TableHead>Type</TableHead> : null}
            {has('region') ? <TableHead>Region</TableHead> : null}
            {has('tags') ? <TableHead>Tags</TableHead> : null}
            {has('analytics') ? <TableHead className="text-right">Uptime 30d</TableHead> : null}
            <TableHead>Interval</TableHead>
            <TableHead>Last check</TableHead>
            {has('createdAt') ? <TableHead>Created</TableHead> : null}
            {has('user') ? <TableHead>Creator</TableHead> : null}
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

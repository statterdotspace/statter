'use client';

import Link from 'next/link';
import { Activity, UserRound } from 'lucide-react';
import type { Monitor } from '@/entities';
import { useDateFormatter } from '@/shared/lib/date';
import { monitorStatusClass } from '@/entities/monitor';
import { Badge } from '@statter/ui/components/badge';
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
import { MonitorActionsMenu } from './monitor-actions-menu';

interface MonitorTableProps {
  monitors: Monitor[];
  workspaceSlug: string;
  displayProperties: string[];
  selectedMonitorIds: ReadonlySet<string>;
  onToggleSelect: (monitorId: string, checked: boolean) => void;
  onEdit: (monitor: Monitor) => void;
  onDelete: (monitor: Monitor) => void;
}

const MonitorTable = ({
  monitors,
  workspaceSlug,
  displayProperties,
  selectedMonitorIds,
  onToggleSelect,
  onEdit,
  onDelete,
}: MonitorTableProps) => {
  const formatter = useDateFormatter();
  const has = (property: string) => displayProperties.includes(property);

  return (
    <div className="overflow-x-auto rounded-xl border border-neutral-200">
      <Table>
        <TableHeader>
          <TableRow className="bg-zinc-50">
            <TableHead className="w-10" />
            <TableHead>Name</TableHead>
            {has('url') ? <TableHead>URL</TableHead> : null}
            {has('type') ? <TableHead>Type</TableHead> : null}
            {has('region') ? <TableHead>Region</TableHead> : null}
            {has('status') ? <TableHead>Status</TableHead> : null}
            {has('tags') ? <TableHead>Tags</TableHead> : null}
            {has('createdAt') ? <TableHead>Created</TableHead> : null}
            {has('user') ? <TableHead>Creator</TableHead> : null}
            {has('analytics') ? <TableHead className="text-right">Uptime</TableHead> : null}
            <TableHead className="w-10" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {monitors.map((monitor) => {
            const isSelected = selectedMonitorIds.has(monitor.id);
            return (
              <TableRow key={monitor.id} data-checked={isSelected}>
                <TableCell>
                  <Checkbox
                    aria-label={`Select ${monitor.name}`}
                    checked={isSelected}
                    onCheckedChange={(checked) => onToggleSelect(monitor.id, checked === true)}
                  />
                </TableCell>
                <TableCell>
                  <Link
                    href={`/${workspaceSlug}/monitors/${monitor.id}`}
                    className="flex items-center gap-2 font-medium text-neutral-900 hover:text-primary"
                  >
                    {has('icon') ? (
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-neutral-200 text-neutral-600">
                        <Activity className="size-3.5" />
                      </span>
                    ) : null}
                    <span className="max-w-[240px] truncate">{monitor.name}</span>
                  </Link>
                </TableCell>
                {has('url') ? (
                  <TableCell className="text-muted-foreground">
                    <span className="block max-w-[280px] truncate">{monitor.url ?? '—'}</span>
                  </TableCell>
                ) : null}
                {has('type') ? (
                  <TableCell className="text-muted-foreground tabular-nums">
                    {monitor.type.toUpperCase()}
                  </TableCell>
                ) : null}
                {has('region') ? (
                  <TableCell className="text-muted-foreground">
                    {(monitor.regions ?? []).map((region) => region.toUpperCase()).join(', ')}
                  </TableCell>
                ) : null}
                {has('status') ? (
                  <TableCell>
                    <span
                      className={cn(
                        'rounded-full border px-2 py-0.5 text-xs font-medium',
                        monitorStatusClass[monitor.status]
                      )}
                    >
                      {monitor.status}
                    </span>
                  </TableCell>
                ) : null}
                {has('tags') ? (
                  <TableCell>
                    {monitor.tags.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {monitor.tags.slice(0, 3).map((tag) => (
                          <Badge key={tag} variant="secondary" className="font-normal">
                            {tag}
                          </Badge>
                        ))}
                        {monitor.tags.length > 3 ? (
                          <span className="text-xs text-muted-foreground">
                            +{monitor.tags.length - 3}
                          </span>
                        ) : null}
                      </div>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                ) : null}
                {has('createdAt') ? (
                  <TableCell className="text-muted-foreground whitespace-nowrap tabular-nums">
                    {formatter.mediumDate(monitor.createdAt)}
                  </TableCell>
                ) : null}
                {has('user') ? (
                  <TableCell>
                    {monitor.createdById ? (
                      <span className="flex size-6 items-center justify-center rounded-full bg-muted text-muted-foreground">
                        <UserRound className="size-3.5" />
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                ) : null}
                {has('analytics') ? (
                  <TableCell className="text-right tabular-nums text-muted-foreground">
                    {monitor.uptime30dPct !== null ? `${monitor.uptime30dPct}%` : '—'}
                  </TableCell>
                ) : null}
                <TableCell>
                  <MonitorActionsMenu
                    onEdit={() => onEdit(monitor)}
                    onDelete={() => onDelete(monitor)}
                  />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
};

export { MonitorTable };

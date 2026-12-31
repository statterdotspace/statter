// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { ArrowDown, ArrowUp, ChevronsUpDown, ScrollText } from 'lucide-react';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@statter/ui/components/empty';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';
import { Skeleton } from '@statter/ui/components/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@statter/ui/components/table';
import {
  auditLogActionLabel,
  auditLogUserTypeLabel,
  type AuditLog,
  type AuditLogSort,
  type AuditLogSortField,
} from '@/proprietary/entities/audit-log';
import { useDateFormatter } from '@/shared/lib/date';
import { cn } from '@/shared/lib/utils';

interface AuditLogTableProps {
  entries: AuditLog[];
  isLoading: boolean;
  sort: AuditLogSort;
  onSortChange: (field: AuditLogSortField) => void;
  onSelect: (entry: AuditLog) => void;
}

interface SortableHeadProps {
  field: AuditLogSortField;
  sort: AuditLogSort;
  onSortChange: (field: AuditLogSortField) => void;
  children: string;
}

const SortableHead = ({ field, sort, onSortChange, children }: SortableHeadProps) => {
  const isActive = sort.sortBy === field;
  const Icon = !isActive ? ChevronsUpDown : sort.sortOrder === 'ASC' ? ArrowUp : ArrowDown;

  return (
    <TableHead
      aria-sort={!isActive ? 'none' : sort.sortOrder === 'ASC' ? 'ascending' : 'descending'}
    >
      <button
        type="button"
        onClick={() => onSortChange(field)}
        className={cn(
          '-ml-1 inline-flex items-center gap-1 rounded px-1 py-0.5 hover:text-foreground',
          isActive && 'text-foreground'
        )}
      >
        {children}
        <Icon className={cn('size-3', isActive ? 'text-foreground' : 'text-muted-foreground/60')} />
      </button>
    </TableHead>
  );
};

const AuditLogTable = ({
  entries,
  isLoading,
  sort,
  onSortChange,
  onSelect,
}: AuditLogTableProps) => {
  const formatter = useDateFormatter();

  if (isLoading) {
    return (
      <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-background">
        <div className="flex h-8 items-center gap-6 px-3">
          <Skeleton className="h-3 w-14" />
          <Skeleton className="h-3 w-14" />
          <Skeleton className="h-3 w-10" />
        </div>
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className="flex h-10 items-center gap-6 px-3">
            <Skeleton className="h-3.5 w-36" />
            <Skeleton className="h-3 w-28" />
            <Skeleton className="hidden h-3 w-40 sm:block" />
            <Skeleton className="ml-auto h-3 w-32" />
          </div>
        ))}
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <Empty className="md:mt-20">
        <EmptyHeader>
          <EmptyMedia>
            <EmptyIllustration icon={ScrollText} />
          </EmptyMedia>
          <EmptyTitle>No matching entries</EmptyTitle>
          <EmptyDescription>Try another search or widen the date range.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-background">
      <Table className="text-sm">
        <TableHeader>
          <TableRow className="hover:bg-transparent [&>th]:h-8 [&>th]:text-xs [&>th]:font-medium [&>th]:text-muted-foreground">
            <SortableHead field="action" sort={sort} onSortChange={onSortChange}>
              Action
            </SortableHead>
            <SortableHead field="targetLabel" sort={sort} onSortChange={onSortChange}>
              Target
            </SortableHead>
            <SortableHead field="userEmail" sort={sort} onSortChange={onSortChange}>
              User
            </SortableHead>
            <SortableHead field="ip" sort={sort} onSortChange={onSortChange}>
              IP
            </SortableHead>
            <SortableHead field="createdAt" sort={sort} onSortChange={onSortChange}>
              When
            </SortableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {entries.map((entry) => (
            <TableRow
              key={entry.id}
              className="h-10 cursor-pointer hover:bg-muted/40"
              onClick={() => onSelect(entry)}
            >
              <TableCell className="py-1.5 font-medium text-foreground">
                {auditLogActionLabel(entry.action)}
              </TableCell>
              <TableCell className="max-w-[260px] truncate py-1.5 text-xs text-muted-foreground">
                {entry.targetLabel ?? entry.targetId ?? '—'}
              </TableCell>
              <TableCell className="py-1.5">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="inline-flex h-5 shrink-0 items-center rounded-md border border-border bg-muted/60 px-1.5 text-[11px] leading-none text-muted-foreground">
                    {auditLogUserTypeLabel(entry.userType)}
                  </span>
                  <span className="truncate text-xs text-foreground/80">
                    {entry.userEmail ?? '—'}
                  </span>
                </div>
              </TableCell>
              <TableCell className="py-1.5 font-mono text-xs text-muted-foreground">
                {entry.ip ?? '—'}
              </TableCell>
              <TableCell className="py-1.5 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                {formatter.dateTimeSeconds(entry.createdAt)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};

export { AuditLogTable };

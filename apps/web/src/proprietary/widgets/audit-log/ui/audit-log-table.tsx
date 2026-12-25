// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { ArrowDown, ArrowUp, ChevronsUpDown, ScrollText } from 'lucide-react';
import { Badge } from '@statter/ui/components/badge';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@statter/ui/components/empty';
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
import { EmptyIllustration } from '@/shared/ui/empty-illustration';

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
        className="-ml-1 inline-flex items-center gap-1 rounded px-1 py-0.5 hover:text-foreground"
      >
        {children}
        <Icon className={cn('size-3.5', isActive ? 'text-foreground' : 'text-neutral-400')} />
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
      <div className="space-y-2">
        <Skeleton className="h-10 rounded-lg" />
        <Skeleton className="h-10 rounded-lg" />
        <Skeleton className="h-10 rounded-lg" />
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
    <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-background">
      <Table>
        <TableHeader>
          <TableRow className="bg-zinc-50">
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
            <TableRow key={entry.id} className="cursor-pointer" onClick={() => onSelect(entry)}>
              <TableCell className="font-medium">{auditLogActionLabel(entry.action)}</TableCell>
              <TableCell className="text-muted-foreground">
                {entry.targetLabel ?? entry.targetId ?? '—'}
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{auditLogUserTypeLabel(entry.userType)}</Badge>
                  <span className="text-muted-foreground">{entry.userEmail ?? '—'}</span>
                </div>
              </TableCell>
              <TableCell className="text-muted-foreground">{entry.ip ?? '—'}</TableCell>
              <TableCell className="text-muted-foreground">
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

'use client';

import type { MouseEvent } from 'react';
import { Users } from 'lucide-react';
import {
  canManageMember,
  type WorkspaceMemberRow as WorkspaceMember,
  type WorkspaceMembersListMeta,
} from '@/entities';
import type { ListViewMode } from '@/entities/workspace-preferences';
import { useMemberSelection } from '@/features/workspace/member-selection/member-selection';
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@statter/ui/components/pagination';
import { Skeleton } from '@statter/ui/components/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@statter/ui/components/table';
import { cn } from '@/shared/lib/utils';
import { SectionEmpty } from '@/shared/ui/section-empty';
import { WorkspaceMemberCard } from './workspace-member-card';
import { WorkspaceMemberRow } from './workspace-member-row';

interface WorkspaceMembersSettingsProps {
  rows: WorkspaceMember[];
  meta?: WorkspaceMembersListMeta;
  /** Requested page; may be ahead of `meta.page` while the next page loads. */
  page: number;
  isLoading: boolean;
  processingRowId: string | null;
  viewMode: ListViewMode;
  displayProperties: string[];
  onRevoke: (invitationId: string) => void;
  onRemove: (memberId: string) => void;
  onPageChange: (page: number) => void;
}

const getVisiblePages = (page: number, totalPages: number) => {
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, start + 4);

  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
};

const MembersPagination = ({
  meta,
  page,
  onPageChange,
  className,
}: {
  meta: WorkspaceMembersListMeta;
  page: number;
  onPageChange: (page: number) => void;
  className?: string;
}) => {
  const rangeStart = meta.total > 0 ? (meta.page - 1) * meta.perPage + 1 : 0;
  const rangeEnd = Math.min(meta.page * meta.perPage, meta.total);

  return (
    <div
      className={cn(
        'flex min-h-10 flex-wrap items-center justify-between gap-2 px-3 py-1',
        className
      )}
    >
      <span className="text-xs text-muted-foreground tabular-nums">
        {rangeStart}–{rangeEnd} of {meta.total} {meta.total === 1 ? 'person' : 'people'}
      </span>
      {meta.totalPages > 1 ? (
        <Pagination className="mx-0 w-auto justify-end">
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious
                href="#"
                aria-disabled={page <= 1}
                className={page <= 1 ? 'pointer-events-none opacity-50' : undefined}
                onClick={(event: MouseEvent<HTMLAnchorElement>) => {
                  event.preventDefault();
                  if (page > 1) {
                    onPageChange(page - 1);
                  }
                }}
              />
            </PaginationItem>

            {getVisiblePages(page, meta.totalPages).map((pageNumber) => (
              <PaginationItem key={pageNumber}>
                <PaginationLink
                  href="#"
                  isActive={pageNumber === page}
                  onClick={(event: MouseEvent<HTMLAnchorElement>) => {
                    event.preventDefault();
                    onPageChange(pageNumber);
                  }}
                >
                  {pageNumber}
                </PaginationLink>
              </PaginationItem>
            ))}

            <PaginationItem>
              <PaginationNext
                href="#"
                aria-disabled={page >= meta.totalPages}
                className={page >= meta.totalPages ? 'pointer-events-none opacity-50' : undefined}
                onClick={(event: MouseEvent<HTMLAnchorElement>) => {
                  event.preventDefault();
                  if (page < meta.totalPages) {
                    onPageChange(page + 1);
                  }
                }}
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      ) : null}
    </div>
  );
};

const MembersTableSkeleton = () =>
  Array.from({ length: 5 }, (_, index) => (
    <TableRow key={index} className="h-11 hover:bg-transparent">
      <TableCell className="w-9 py-1.5 pr-0">
        <Skeleton className="size-4 rounded" />
      </TableCell>
      <TableCell className="py-1.5">
        <Skeleton className="h-3.5 w-48" />
      </TableCell>
      <TableCell className="py-1.5">
        <Skeleton className="h-3.5 w-14" />
      </TableCell>
      <TableCell className="py-1.5">
        <Skeleton className="h-3.5 w-16" />
      </TableCell>
      <TableCell className="py-1.5" />
    </TableRow>
  ));

const WorkspaceMembersSettings = ({
  rows,
  meta,
  page,
  isLoading,
  processingRowId,
  viewMode,
  displayProperties,
  onRevoke,
  onRemove,
  onPageChange,
}: WorkspaceMembersSettingsProps) => {
  const selection = useMemberSelection();
  const has = (property: string) => displayProperties.includes(property);

  if (!isLoading && rows.length === 0) {
    return (
      <SectionEmpty
        icon={Users}
        title="No members or invitations yet"
        description="Invite teammates to collaborate in this workspace."
      />
    );
  }

  const items = rows.map((row) => ({
    row,
    key: `${row.status}-${row.id}`,
    canManage: canManageMember(meta?.currentUserRole, row.role),
    isSelected: selection.selected.has(row.id),
    isBusy: processingRowId === row.id || selection.isDeleting,
  }));

  if (viewMode === 'cards') {
    return (
      <div className="space-y-3">
        {isLoading
          ? Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} className="h-17.5 rounded-xl" />
            ))
          : items.map(({ key, ...item }) => (
              <WorkspaceMemberCard
                key={key}
                {...item}
                has={has}
                onToggleSelect={selection.toggle}
                onRevoke={onRevoke}
                onRemove={onRemove}
              />
            ))}
        {meta ? <MembersPagination meta={meta} page={page} onPageChange={onPageChange} /> : null}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-background">
      <div className="overflow-x-auto">
        <Table className="text-sm">
          <TableHeader>
            <TableRow className="hover:bg-transparent [&>th]:h-8 [&>th]:text-xs [&>th]:font-medium [&>th]:text-muted-foreground">
              <TableHead className="w-9 pr-0" />
              <TableHead>Member</TableHead>
              {has('role') ? <TableHead>Role</TableHead> : null}
              {has('status') ? <TableHead>Status</TableHead> : null}
              <TableHead className="w-px" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <MembersTableSkeleton />
            ) : (
              items.map(({ key, ...item }) => (
                <WorkspaceMemberRow
                  key={key}
                  {...item}
                  has={has}
                  onToggleSelect={selection.toggle}
                  onRevoke={onRevoke}
                  onRemove={onRemove}
                />
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {meta ? (
        <MembersPagination
          meta={meta}
          page={page}
          onPageChange={onPageChange}
          className="border-t border-border"
        />
      ) : null}
    </div>
  );
};

export { WorkspaceMembersSettings };

'use client';

import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@statter/ui/components/empty';

import type { MouseEvent } from 'react';
import { Mail, MailMinus, Shield, Trash2, UserRound, Users } from 'lucide-react';
import type { WorkspaceMemberRow, WorkspaceMembersListMeta } from '@/entities';
import { useMemberSelection } from '@/features/workspace/member-selection/member-selection';
import { Checkbox } from '@statter/ui/components/checkbox';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@statter/ui/components/badge';
import { Button } from '@statter/ui/components/button';
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@statter/ui/components/pagination';
import { Skeleton } from '@statter/ui/components/skeleton';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';

interface WorkspaceMembersSettingsProps {
  rows: WorkspaceMemberRow[];
  meta?: WorkspaceMembersListMeta;
  /** Requested page; may be ahead of `meta.page` while the next page loads. */
  page: number;
  isLoading: boolean;
  processingRowId: string | null;
  onRevoke: (invitationId: string) => void;
  onRemove: (memberId: string) => void;
  onPageChange: (page: number) => void;
}

const getVisiblePages = (page: number, totalPages: number) => {
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, start + 4);

  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
};

const WorkspaceMembersSettings = ({
  rows,
  meta,
  page,
  isLoading,
  processingRowId,
  onRevoke,
  onRemove,
  onPageChange,
}: WorkspaceMembersSettingsProps) => {
  const selection = useMemberSelection();
  const currentUserRole = meta?.currentUserRole;
  const canManageRow = (row: WorkspaceMemberRow) => {
    if (currentUserRole === 'owner') {
      return true;
    }

    if (currentUserRole === 'admin' && row.role === 'member') {
      return true;
    }

    return false;
  };

  return (
    <section className="space-y-4">
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-24 w-full rounded-2xl" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia>
              <EmptyIllustration icon={Users} />
            </EmptyMedia>
            <EmptyTitle>No members or invitations yet</EmptyTitle>
            <EmptyDescription>Invite teammates to collaborate in this workspace.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="space-y-3">
          {rows.map((row) => {
            const isRowPending = processingRowId === row.id;
            const isInvited = row.status === 'invited';

            return (
              <div
                key={`${row.status}-${row.id}`}
                className="p-2 bg-zinc-50 border border-neutral-200 rounded-xl"
              >
                <article className="flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3 transition-colors shadow-md bg-background shadow-foreground/7.5">
                  <div className="group/select relative mt-0.5 flex size-11 shrink-0 items-center justify-center">
                    <div
                      aria-hidden="true"
                      className={cn(
                        'pointer-events-none absolute flex size-11 items-center justify-center rounded-full border border-neutral-200 text-neutral-700 transition-opacity',
                        selection.selected.has(row.id)
                          ? 'opacity-0'
                          : canManageRow(row)
                            ? 'opacity-100 group-hover/select:opacity-0 group-has-[:focus-visible]/select:opacity-0'
                            : 'opacity-100'
                      )}
                    >
                      {isInvited ? <Mail className="size-5" /> : <UserRound className="size-5" />}
                    </div>
                    {canManageRow(row) ? (
                      <Checkbox
                        aria-label={`Select ${row.email}`}
                        checked={selection.selected.has(row.id)}
                        onCheckedChange={(checked) => selection.toggle(row, checked === true)}
                        disabled={selection.isDeleting || isRowPending}
                        className={cn(
                          'size-11 rounded-full border-neutral-300 bg-transparent transition-opacity data-checked:border-neutral-900 data-checked:bg-neutral-900 data-checked:text-white [&_[data-slot=checkbox-indicator]>svg]:size-5',
                          selection.selected.has(row.id)
                            ? 'opacity-100'
                            : 'opacity-0 group-hover/select:opacity-100 focus-visible:opacity-100'
                        )}
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5 py-0.5">
                    <h4 className="break-all text-sm leading-tight font-semibold text-neutral-900">
                      {row.email}
                    </h4>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-neutral-500">
                      <span className="inline-flex items-center gap-1.5 capitalize">
                        <Shield className="size-3.5" />
                        {row.role}
                      </span>
                      <Badge variant={isInvited ? 'secondary' : 'outline'} className="capitalize">
                        {row.status}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex w-full justify-end sm:w-auto">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => (isInvited ? onRevoke(row.id) : onRemove(row.id))}
                      disabled={!canManageRow(row) || isRowPending || selection.isDeleting}
                      aria-label={`${isInvited ? 'Revoke invitation for' : 'Remove'} ${row.email}`}
                    >
                      {isInvited ? (
                        <MailMinus className="mr-1 size-4" />
                      ) : (
                        <Trash2 className="mr-1 size-4" />
                      )}
                      {isInvited ? 'Revoke' : 'Remove'}
                    </Button>
                  </div>
                </article>
              </div>
            );
          })}
        </div>
      )}

      {meta && meta.totalPages > 1 ? (
        <Pagination className="justify-end">
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious
                href="#"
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
    </section>
  );
};

export { WorkspaceMembersSettings };

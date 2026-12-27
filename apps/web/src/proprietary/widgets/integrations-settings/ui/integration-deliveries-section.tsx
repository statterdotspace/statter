// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { Fragment } from 'react';
import {
  ChevronRight,
  ExternalLink,
  RotateCcw,
  ScrollText,
  Send,
  Ticket,
  TriangleAlert,
} from 'lucide-react';
import { Button } from '@statter/ui/components/button';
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
import { Tooltip, TooltipContent, TooltipTrigger } from '@statter/ui/components/tooltip';
import {
  integrationDeliveryFilterOptions,
  integrationProviderMeta,
} from '@/proprietary/entities/integration';
import type { IntegrationConnection, IntegrationTarget } from '@/proprietary/entities/integration';
import { EditorOnly } from '@/proprietary/features/integration';
import { cn } from '@/shared/lib/utils';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';
import { RelativeTime, StatusDot } from '@/shared/ui/list-meta';
import { useConnectionDeliveries, type DeliveryRow } from '../model/use-connection-deliveries';

interface IntegrationDeliveriesSectionProps {
  connection: IntegrationConnection;
  targets: IntegrationTarget[];
  canWrite: boolean;
}

const COLUMNS = 5;

const RetryButton = ({
  isRetrying,
  blockedReason,
  canWrite,
  onRetry,
}: {
  isRetrying: boolean;
  blockedReason: string | null;
  canWrite: boolean;
  onRetry: () => void;
}) => {
  const button = (
    <Button
      size="xs"
      variant="outline"
      disabled={isRetrying || Boolean(blockedReason) || !canWrite}
      onClick={onRetry}
    >
      <RotateCcw />
      {isRetrying ? 'Queuing…' : 'Retry'}
    </Button>
  );

  if (!canWrite) return <EditorOnly allowed={false}>{button}</EditorOnly>;
  if (!blockedReason) return button;
  return (
    <Tooltip>
      <TooltipTrigger render={<span tabIndex={0} className="inline-flex" />}>
        {button}
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs">
        {blockedReason}
      </TooltipContent>
    </Tooltip>
  );
};

const DeliveryDetails = ({ row, retry }: { row: DeliveryRow; retry: React.ReactNode }) => {
  const { delivery } = row;
  return (
    <dl className="grid gap-x-6 gap-y-2 text-xs sm:grid-cols-[8rem_1fr]">
      {delivery.lastError ? (
        <>
          <dt className="text-muted-foreground">Last error</dt>
          <dd className="font-mono break-words whitespace-pre-wrap text-destructive">
            {delivery.lastError}
            {delivery.lastStatusCode ? ` (HTTP ${delivery.lastStatusCode})` : ''}
          </dd>
        </>
      ) : null}
      <dt className="text-muted-foreground">Attempts</dt>
      <dd className="text-foreground/90 tabular-nums">
        {delivery.attempts} of {delivery.maxAttempts}
      </dd>
      {row.nextAttempt ? (
        <>
          <dt className="text-muted-foreground">Next attempt</dt>
          <dd className="text-foreground/90">
            <RelativeTime relative={row.nextAttempt.relative} exact={row.nextAttempt.exact} />
            <span className="text-muted-foreground"> — retried automatically</span>
          </dd>
        </>
      ) : null}
      {row.canRetry ? (
        <>
          <dt className="text-muted-foreground">What now</dt>
          <dd className="flex flex-col items-start gap-2 text-muted-foreground">
            Statter gave up after the last attempt. Fix the cause (often the connection or the
            target’s permissions), then send it again with a fresh set of attempts.
            {retry}
          </dd>
        </>
      ) : null}
      {row.completedExact ? (
        <>
          <dt className="text-muted-foreground">Finished</dt>
          <dd className="text-foreground/90">{row.completedExact}</dd>
        </>
      ) : null}
    </dl>
  );
};

/** Every call this connection made to its tracker, newest first; failures open to their error. */
const IntegrationDeliveriesSection = ({
  connection,
  targets,
  canWrite,
}: IntegrationDeliveriesSectionProps) => {
  const {
    rows,
    meta,
    page,
    setPage,
    filter,
    setFilter,
    expandedId,
    toggle,
    isLoading,
    isError,
    refetch,
    retry,
    retryingId,
    retryBlockedReason,
  } = useConnectionDeliveries(connection, targets);
  const Icon = integrationProviderMeta[connection.provider].icon;
  const headingId = `deliveries-${connection.id}`;

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 border-t border-border px-4 py-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4
          id={headingId}
          className="text-xs font-medium tracking-wide text-muted-foreground uppercase"
        >
          Deliveries{meta ? ` · ${meta.total}` : ''}
        </h4>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Filter deliveries by status">
          {integrationDeliveryFilterOptions.map((option) => (
            <Button
              key={option.value}
              size="xs"
              variant={filter === option.value ? 'secondary' : 'ghost'}
              aria-pressed={filter === option.value}
              onClick={() => setFilter(option.value)}
            >
              {option.label}
            </Button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-2 rounded-lg border border-border bg-background p-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-8 w-full" />
          ))}
        </div>
      ) : isError ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm">
          <span className="text-destructive">Could not load the deliveries.</span>
          <Button size="sm" variant="outline" onClick={refetch}>
            Retry
          </Button>
        </div>
      ) : rows.length === 0 ? (
        <Empty className="rounded-lg border border-dashed border-border bg-background p-4">
          <EmptyHeader>
            <EmptyMedia>
              <EmptyIllustration
                icon={ScrollText}
                accents={[Ticket, Send, TriangleAlert]}
                className="w-28"
              />
            </EmptyMedia>
            <EmptyTitle>{filter === 'all' ? 'Nothing sent yet' : 'No deliveries here'}</EmptyTitle>
            <EmptyDescription>
              {filter === 'all'
                ? 'The first delivery appears when a routed incident opens, or when someone files an issue from an incident.'
                : 'No delivery of this connection has this status right now.'}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-background">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8" />
                <TableHead>Time</TableHead>
                <TableHead>Event</TableHead>
                <TableHead>Target / issue</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const { delivery, targetName, issueUrl } = row;
                const isOpen = expandedId === delivery.id;
                const detailsId = `delivery-${delivery.id}`;

                return (
                  <Fragment key={delivery.id}>
                    <TableRow className={cn(isOpen && 'border-b-0 bg-muted/30')}>
                      <TableCell className="w-8 pr-0">
                        {row.hasDetails ? (
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            aria-expanded={isOpen}
                            aria-controls={detailsId}
                            aria-label={isOpen ? 'Hide details' : 'Show details'}
                            onClick={() => toggle(delivery.id)}
                          >
                            <ChevronRight
                              className={cn('transition-transform', isOpen && 'rotate-90')}
                            />
                          </Button>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        <RelativeTime relative={row.createdRelative} exact={row.createdExact} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{row.event}</TableCell>
                      <TableCell>
                        <span className="flex min-w-0 items-center gap-2">
                          <Icon className="size-4 shrink-0" aria-hidden="true" />
                          {issueUrl ? (
                            <a
                              href={issueUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 hover:underline"
                            >
                              {delivery.externalRef}
                              <ExternalLink className="size-3" aria-hidden="true" />
                            </a>
                          ) : (
                            <span>{delivery.externalRef ?? targetName ?? 'Removed target'}</span>
                          )}
                          {delivery.externalRef && targetName ? (
                            <span className="truncate text-xs text-muted-foreground">
                              {targetName}
                            </span>
                          ) : null}
                        </span>
                      </TableCell>
                      <TableCell>
                        <StatusDot meta={row.status} pulse={delivery.status === 'in_flight'} />
                      </TableCell>
                    </TableRow>
                    {isOpen ? (
                      <TableRow id={detailsId} className="bg-muted/30 hover:bg-muted/30">
                        <TableCell />
                        <TableCell colSpan={COLUMNS - 1} className="pt-0 pb-3 whitespace-normal">
                          <DeliveryDetails
                            row={row}
                            retry={
                              <RetryButton
                                isRetrying={retryingId === delivery.id}
                                blockedReason={retryBlockedReason}
                                canWrite={canWrite}
                                onRetry={() => retry(delivery.id)}
                              />
                            }
                          />
                        </TableCell>
                      </TableRow>
                    ) : null}
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {meta && meta.totalPages > 1 ? (
        <div className="flex items-center justify-end gap-2">
          <Button
            size="xs"
            variant="outline"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </Button>
          <span className="text-xs text-muted-foreground tabular-nums">
            {page} / {meta.totalPages}
          </span>
          <Button
            size="xs"
            variant="outline"
            disabled={page >= meta.totalPages}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      ) : null}
    </section>
  );
};

export { IntegrationDeliveriesSection };

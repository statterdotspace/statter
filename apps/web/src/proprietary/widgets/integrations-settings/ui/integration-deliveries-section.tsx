// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { formatDistanceToNow } from 'date-fns';
import { ChevronDown, ExternalLink, ScrollText } from 'lucide-react';
import { Badge } from '@statter/ui/components/badge';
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
  integrationDeliveryVariantLabel,
  integrationDeliveryStatusLabel,
  integrationProviderMeta,
} from '@/proprietary/entities/integration';
import type {
  IntegrationDelivery,
  IntegrationDeliveryFilter,
} from '@/proprietary/entities/integration';
import type { PaginationMeta } from '@/shared/api';
import { useDateFormatter } from '@/shared/lib/date';
import { cn } from '@/shared/lib/utils';
import type { DeliveryRow } from '../model/use-integrations-settings';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';

interface IntegrationDeliveriesSectionProps {
  rows: DeliveryRow[];
  meta: PaginationMeta | null;
  page: number;
  onPageChange: (page: number) => void;
  filter: IntegrationDeliveryFilter;
  onFilterChange: (filter: IntegrationDeliveryFilter) => void;
  isOpen: boolean;
  onToggle: () => void;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}

const DeliveryStatus = ({ delivery }: { delivery: IntegrationDelivery }) => {
  if (delivery.status === 'succeeded') {
    return (
      <Badge
        variant="outline"
        className="border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
      >
        {integrationDeliveryStatusLabel.succeeded}
      </Badge>
    );
  }

  if (delivery.status === 'dead') {
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <Badge variant="destructive" className="cursor-default">
              {integrationDeliveryStatusLabel.dead}
            </Badge>
          }
        />
        <TooltipContent side="top" className="max-w-xs">
          {delivery.lastError ?? 'The delivery failed'}
          {delivery.lastStatusCode ? ` (HTTP ${delivery.lastStatusCode})` : ''}
        </TooltipContent>
      </Tooltip>
    );
  }

  const isRetrying = delivery.attempts > 0 && delivery.status === 'pending';

  return (
    <span className="inline-flex flex-col gap-0.5">
      <Badge variant="outline" className="text-muted-foreground">
        {isRetrying ? 'Retrying' : integrationDeliveryStatusLabel[delivery.status]}
      </Badge>
      {isRetrying ? (
        <span className="text-[11px] text-muted-foreground">
          next {formatDistanceToNow(new Date(delivery.nextAttemptAt), { addSuffix: true })}
        </span>
      ) : null}
    </span>
  );
};

const IntegrationDeliveriesSection = ({
  rows,
  meta,
  page,
  onPageChange,
  filter,
  onFilterChange,
  isOpen,
  onToggle,
  isLoading,
  isError,
  onRetry,
}: IntegrationDeliveriesSectionProps) => {
  const formatter = useDateFormatter();

  return (
    <section aria-labelledby="delivery-log" className="rounded-xl border bg-card">
      <button
        type="button"
        id="delivery-log"
        aria-expanded={isOpen}
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="flex items-center gap-2 text-sm font-semibold">
          Delivery log
          {meta ? <Badge variant="secondary">{meta.total}</Badge> : null}
        </span>
        <ChevronDown
          className={cn(
            'size-4 text-muted-foreground transition-transform',
            isOpen && 'rotate-180'
          )}
        />
      </button>

      {isOpen ? (
        <div className="space-y-3 border-t p-4">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
            {integrationDeliveryFilterOptions.map((option) => (
              <Button
                key={option.value}
                size="sm"
                variant={filter === option.value ? 'secondary' : 'ghost'}
                aria-pressed={filter === option.value}
                onClick={() => onFilterChange(option.value)}
              >
                {option.label}
              </Button>
            ))}
          </div>

          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-9 w-full" />
              ))}
            </div>
          ) : isError ? (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm">
              <span className="text-destructive">Could not load the delivery log.</span>
              <Button size="sm" variant="outline" onClick={onRetry}>
                Retry
              </Button>
            </div>
          ) : rows.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia>
                  <EmptyIllustration icon={ScrollText} />
                </EmptyMedia>
                <EmptyTitle>No deliveries</EmptyTitle>
                <EmptyDescription>
                  {filter === 'all'
                    ? 'Nothing has been sent to a tracker yet.'
                    : 'No deliveries with this status.'}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Time</TableHead>
                    <TableHead>Event</TableHead>
                    <TableHead>Target / issue</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map(({ delivery, provider, targetName, issueUrl }) => {
                    const Icon = provider ? integrationProviderMeta[provider].icon : null;
                    return (
                      <TableRow key={delivery.id}>
                        <TableCell className="whitespace-nowrap text-muted-foreground">
                          <Tooltip>
                            <TooltipTrigger render={<span className="cursor-default" />}>
                              {formatDistanceToNow(new Date(delivery.createdAt), {
                                addSuffix: true,
                              })}
                            </TooltipTrigger>
                            <TooltipContent side="top">
                              {formatter.dateTimeSeconds(delivery.createdAt)}
                            </TooltipContent>
                          </Tooltip>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {integrationDeliveryVariantLabel[delivery.variant]}
                        </TableCell>
                        <TableCell>
                          <span className="flex min-w-0 items-center gap-2">
                            {Icon ? <Icon className="size-4 shrink-0" aria-hidden="true" /> : null}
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
                              <span>{delivery.externalRef ?? targetName ?? '—'}</span>
                            )}
                            {delivery.externalRef && targetName ? (
                              <span className="truncate text-xs text-muted-foreground">
                                {targetName}
                              </span>
                            ) : null}
                          </span>
                        </TableCell>
                        <TableCell>
                          <DeliveryStatus delivery={delivery} />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}

          {meta && meta.totalPages > 1 ? (
            <div className="flex items-center justify-end gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => onPageChange(page - 1)}
              >
                Previous
              </Button>
              <span className="text-xs text-muted-foreground">
                {page} / {meta.totalPages}
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= meta.totalPages}
                onClick={() => onPageChange(page + 1)}
              >
                Next
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
};

export { IntegrationDeliveriesSection };

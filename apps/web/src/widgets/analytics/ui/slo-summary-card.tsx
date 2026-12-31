'use client';

import type { MouseEvent } from 'react';
import { Activity } from 'lucide-react';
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
import { formatDuration, formatUptime } from '@/entities/analytics';
import type { SloSummaryResponse } from '@/entities/analytics';
import { cn } from '@/shared/lib/utils';
import { DetailsSection } from '@/shared/ui/details-layout';
import { StatusDot, type StatusDotMeta } from '@/shared/ui/list-meta';
import { SLO_PAGE_SIZE, useSloTable } from '../model/use-slo-table';
import { AnalyticsSectionEmpty } from './analytics-section-empty';

interface SloSummaryCardProps {
  data?: SloSummaryResponse;
  isLoading?: boolean;
  className?: string;
}

const TITLE = 'SLO / Error budget';
const DESCRIPTION = 'Uptime against the target of each monitor';

const breachingMeta: StatusDotMeta = {
  label: 'Breaching',
  dotClass: 'bg-destructive',
  textClass: 'text-destructive',
};

const headRowClass =
  'hover:bg-transparent [&>th]:h-8 [&>th]:px-3 [&>th]:text-xs [&>th]:font-medium [&>th]:text-muted-foreground';

const SloTableHead = () => (
  <TableHeader>
    <TableRow className={headRowClass}>
      <TableHead>Monitor</TableHead>
      <TableHead className="text-right">Target</TableHead>
      <TableHead className="text-right">Actual</TableHead>
      <TableHead className="text-right">Downtime</TableHead>
      <TableHead className="text-right">Budget left</TableHead>
      <TableHead className="text-right">Burn</TableHead>
    </TableRow>
  </TableHeader>
);

export const SloSummaryCard = ({ data, isLoading, className }: SloSummaryCardProps) => {
  const table = useSloTable(data?.monitors);

  if (isLoading || !data) {
    return (
      <DetailsSection title={TITLE} description={DESCRIPTION} className={className}>
        <div className="overflow-x-auto rounded-lg border border-border">
          <Table className="text-sm">
            <SloTableHead />
            <TableBody>
              {Array.from({ length: Math.min(SLO_PAGE_SIZE, 5) }).map((_, i) => (
                <TableRow key={i} className="h-10 hover:bg-transparent">
                  {Array.from({ length: 6 }).map((__, j) => (
                    <TableCell key={j} className={cn('px-3 py-1.5', j > 0 && 'text-right')}>
                      <Skeleton className={cn('h-3.5', j === 0 ? 'w-32' : 'ml-auto w-12')} />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </DetailsSection>
    );
  }

  const onPage = (event: MouseEvent<HTMLAnchorElement>, page: number) => {
    event.preventDefault();
    table.setPage(page);
  };

  return (
    <DetailsSection
      title={TITLE}
      description={DESCRIPTION}
      className={className}
      action={
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>
            Avg uptime{' '}
            <span className="font-medium text-foreground tabular-nums">
              {formatUptime(data.averageUptimePct)}
            </span>
          </span>
          <span aria-hidden>·</span>
          <span>
            Breaching{' '}
            <span
              className={cn(
                'font-medium tabular-nums',
                data.breachingCount > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              )}
            >
              {data.breachingCount}
            </span>
          </span>
        </div>
      }
    >
      {table.totalRows === 0 ? (
        <AnalyticsSectionEmpty
          icon={Activity}
          title="No monitors yet"
          description="Add a monitor to track uptime and error budgets."
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-border">
          <div className="overflow-x-auto">
            <Table className="text-sm">
              <SloTableHead />
              <TableBody>
                {table.rows.map((monitor) => (
                  <TableRow
                    key={monitor.monitorId}
                    className="h-10 hover:bg-muted/40 [&>td]:px-3 [&>td]:py-1.5"
                  >
                    <TableCell className="max-w-64">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate font-medium" title={monitor.monitorName}>
                          {monitor.monitorName}
                        </span>
                        {monitor.isBreaching ? <StatusDot meta={breachingMeta} /> : null}
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {formatUptime(monitor.sloTargetPct)}
                    </TableCell>
                    <TableCell
                      className={cn(
                        'text-right tabular-nums',
                        monitor.isBreaching
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      )}
                    >
                      {formatUptime(monitor.actualUptimePct)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {formatDuration(monitor.downSeconds)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatDuration(monitor.errorBudgetRemainingSeconds)}
                    </TableCell>
                    <TableCell className="text-right">
                      <BurnBar pct={monitor.errorBudgetBurnPct} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="flex min-h-10 flex-wrap items-center justify-between gap-2 border-t border-border px-3 py-1">
            <span className="text-xs text-muted-foreground tabular-nums">
              {table.rangeStart}–{table.rangeEnd} of {table.totalRows} monitors
            </span>
            {table.totalPages > 1 && (
              <Pagination className="mx-0 w-auto justify-end">
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      href="#"
                      aria-disabled={table.page === 1}
                      className={table.page === 1 ? 'pointer-events-none opacity-50' : undefined}
                      onClick={(event: MouseEvent<HTMLAnchorElement>) =>
                        onPage(event, table.page - 1)
                      }
                    />
                  </PaginationItem>

                  {table.visiblePages.map((pageNumber) => (
                    <PaginationItem key={pageNumber}>
                      <PaginationLink
                        href="#"
                        isActive={pageNumber === table.page}
                        onClick={(event: MouseEvent<HTMLAnchorElement>) =>
                          onPage(event, pageNumber)
                        }
                      >
                        {pageNumber}
                      </PaginationLink>
                    </PaginationItem>
                  ))}

                  <PaginationItem>
                    <PaginationNext
                      href="#"
                      aria-disabled={table.page === table.totalPages}
                      className={
                        table.page === table.totalPages
                          ? 'pointer-events-none opacity-50'
                          : undefined
                      }
                      onClick={(event: MouseEvent<HTMLAnchorElement>) =>
                        onPage(event, table.page + 1)
                      }
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            )}
          </div>
        </div>
      )}
    </DetailsSection>
  );
};

const BurnBar = ({ pct }: { pct: number }) => {
  const clamped = Math.min(100, Math.max(0, pct));
  const color =
    clamped >= 100
      ? 'bg-destructive'
      : clamped >= 75
        ? 'bg-orange-500'
        : clamped >= 50
          ? 'bg-amber-500'
          : 'bg-emerald-500';
  return (
    <div className="flex items-center justify-end gap-2">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
        <div className={cn('h-full rounded-full', color)} style={{ width: `${clamped}%` }} />
      </div>
      <span className="w-10 text-right text-xs tabular-nums text-muted-foreground">
        {clamped.toFixed(0)}%
      </span>
    </div>
  );
};

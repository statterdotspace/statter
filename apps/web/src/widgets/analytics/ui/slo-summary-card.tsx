'use client';

import type { MouseEvent } from 'react';
import { Activity } from 'lucide-react';
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@statter/ui/components/empty';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@statter/ui/components/card';
import { Badge } from '@statter/ui/components/badge';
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
import { useSloTable } from '../model/use-slo-table';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';

interface SloSummaryCardProps {
  data?: SloSummaryResponse;
  isLoading?: boolean;
}

export const SloSummaryCard = ({ data, isLoading }: SloSummaryCardProps) => {
  const table = useSloTable(data?.monitors);

  if (isLoading || !data) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>SLO / Error budget</CardTitle>
          <CardDescription>Uptime against the target of each monitor</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </CardContent>
      </Card>
    );
  }

  const onPage = (event: MouseEvent<HTMLAnchorElement>, page: number) => {
    event.preventDefault();
    table.setPage(page);
  };

  return (
    <Card>
      <CardHeader className="border-b pb-4">
        <CardTitle>SLO / Error budget</CardTitle>
        <CardDescription>Uptime against the target of each monitor</CardDescription>
        <CardAction>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>
              Avg uptime: <b className="text-foreground">{formatUptime(data.averageUptimePct)}</b>
            </span>
            <span>·</span>
            <span>
              Breaching:{' '}
              <b className={data.breachingCount > 0 ? 'text-red-600' : 'text-emerald-600'}>
                {data.breachingCount}
              </b>
            </span>
          </div>
        </CardAction>
      </CardHeader>
      <CardContent className="px-0">
        <Table>
          <TableHeader className="bg-muted/40">
            <TableRow>
              <TableHead className="px-4">Monitor</TableHead>
              <TableHead className="px-4 text-right">Target</TableHead>
              <TableHead className="px-4 text-right">Actual</TableHead>
              <TableHead className="px-4 text-right">Downtime</TableHead>
              <TableHead className="px-4 text-right">Budget left</TableHead>
              <TableHead className="px-4 text-right">Burn</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {table.totalRows === 0 && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={6} className="px-4 py-6 text-center text-muted-foreground">
                  <Empty>
                    <EmptyHeader>
                      <EmptyMedia>
                        <EmptyIllustration icon={Activity} className="w-24" />
                      </EmptyMedia>
                      <EmptyTitle>No monitors yet</EmptyTitle>
                      <EmptyDescription>
                        Add a monitor to track uptime and error budgets.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                </TableCell>
              </TableRow>
            )}
            {table.rows.map((monitor) => (
              <TableRow key={monitor.monitorId}>
                <TableCell className="px-4">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{monitor.monitorName}</span>
                    {monitor.isBreaching && (
                      <Badge variant="destructive" className="text-xs">
                        Breaching
                      </Badge>
                    )}
                  </div>
                </TableCell>
                <TableCell className="px-4 text-right font-mono text-xs">
                  {formatUptime(monitor.sloTargetPct)}
                </TableCell>
                <TableCell
                  className={`px-4 text-right font-mono text-xs ${
                    monitor.isBreaching ? 'text-red-600' : 'text-emerald-600'
                  }`}
                >
                  {formatUptime(monitor.actualUptimePct)}
                </TableCell>
                <TableCell className="px-4 text-right font-mono text-xs text-muted-foreground">
                  {formatDuration(monitor.downSeconds)}
                </TableCell>
                <TableCell className="px-4 text-right font-mono text-xs">
                  {formatDuration(monitor.errorBudgetRemainingSeconds)}
                </TableCell>
                <TableCell className="px-4 text-right">
                  <BurnBar pct={monitor.errorBudgetBurnPct} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
      {table.totalRows > 0 && (
        <CardFooter className="flex-wrap justify-between gap-2">
          <span className="text-xs text-muted-foreground">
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
                      onClick={(event: MouseEvent<HTMLAnchorElement>) => onPage(event, pageNumber)}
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
                      table.page === table.totalPages ? 'pointer-events-none opacity-50' : undefined
                    }
                    onClick={(event: MouseEvent<HTMLAnchorElement>) =>
                      onPage(event, table.page + 1)
                    }
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          )}
        </CardFooter>
      )}
    </Card>
  );
};

const BurnBar = ({ pct }: { pct: number }) => {
  const clamped = Math.min(100, Math.max(0, pct));
  const color =
    clamped >= 100
      ? 'bg-red-500'
      : clamped >= 75
        ? 'bg-orange-500'
        : clamped >= 50
          ? 'bg-yellow-500'
          : 'bg-emerald-500';
  return (
    <div className="flex items-center justify-end gap-2">
      <div className="h-2 w-20 overflow-hidden rounded-full bg-muted">
        <div className={`h-full ${color}`} style={{ width: `${clamped}%` }} />
      </div>
      <span className="w-12 text-right font-mono text-xs">{clamped.toFixed(0)}%</span>
    </div>
  );
};

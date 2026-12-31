'use client';

import Link from 'next/link';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { sslGradeClass, SSL_WARN_THRESHOLDS } from '@/entities/ssl';
import { cn } from '@/shared/lib/utils';
import { DetailsSection } from '@/shared/ui/details-layout';
import { StatusDot } from '@/shared/ui/list-meta';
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
import { sslExpiryMeta, sslGradeChipClass } from '../lib/ssl-view';
import { useSslWatchlist } from '../model/use-ssl-watchlist';

interface SslWatchlistProps {
  workspaceSlug: string;
}

/**
 * Every certificate in the workspace with days remaining, soonest first —
 * the view that turns the TLS section of a questionnaire into a screenshot.
 */
const SslWatchlist = ({ workspaceSlug }: SslWatchlistProps) => {
  const watchlist = useSslWatchlist();

  return (
    <DetailsSection
      title={
        <>
          Certificate watchlist
          {watchlist.expiringSoonCount > 0 ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400">
              <ShieldAlert className="size-3.5" />
              {watchlist.expiringSoonCount} expiring within {watchlist.widestThreshold}d
            </span>
          ) : null}
        </>
      }
      description={`Warnings escalate at ${SSL_WARN_THRESHOLDS.join(', ')} days — the last two open an incident that can page the on-call.`}
    >
      {!watchlist.isLoading && watchlist.snapshots.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia>
              <EmptyIllustration icon={ShieldCheck} />
            </EmptyMedia>
            <EmptyTitle>No certificates yet</EmptyTitle>
            <EmptyDescription>
              Add an SSL monitor to verify its certificate chain daily.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <Table className="text-sm">
            <TableHeader>
              <TableRow className="hover:bg-transparent [&>th]:h-8 [&>th]:text-xs [&>th]:font-medium [&>th]:text-muted-foreground">
                <TableHead>Monitor</TableHead>
                <TableHead>Host</TableHead>
                <TableHead>Issuer</TableHead>
                <TableHead>Grade</TableHead>
                <TableHead className="text-right">Expiry</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {watchlist.isLoading
                ? [0, 1, 2].map((index) => (
                    <TableRow key={index} className="h-10">
                      {Array.from({ length: 5 }, (_, cell) => (
                        <TableCell key={cell} className="py-1.5">
                          <Skeleton className={cn('h-3.5 w-20', cell === 4 && 'ml-auto')} />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                : watchlist.snapshots.map((snapshot) => (
                    <TableRow key={snapshot.id} className="h-10 hover:bg-muted/40 [&>td]:py-1.5">
                      <TableCell className="max-w-[240px]">
                        <Link
                          href={`/${workspaceSlug}/monitors/${snapshot.monitorId}`}
                          className="block truncate font-medium text-foreground transition-colors hover:text-primary"
                        >
                          {snapshot.monitor?.name ?? snapshot.host}
                        </Link>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {snapshot.host}
                      </TableCell>
                      <TableCell className="max-w-[220px] truncate text-xs text-muted-foreground">
                        {snapshot.issuer ?? '—'}
                      </TableCell>
                      <TableCell>
                        {snapshot.grade ? (
                          <span className={cn(sslGradeChipClass, sslGradeClass[snapshot.grade])}>
                            {snapshot.grade}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <StatusDot meta={sslExpiryMeta(snapshot.daysRemaining)} />
                      </TableCell>
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        </div>
      )}
    </DetailsSection>
  );
};

export { SslWatchlist };

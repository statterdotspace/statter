'use client';

import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@statter/ui/components/empty';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  formatDaysRemaining,
  sslExpiryClass,
  sslGradeClass,
  SSL_WARN_THRESHOLDS,
} from '@/entities/ssl';
import { sslApi } from '@/shared/api';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@statter/ui/components/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@statter/ui/components/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@statter/ui/components/table';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';

interface SslWatchlistProps {
  workspaceSlug: string;
}

/**
 * Every certificate in the workspace with days remaining, soonest first —
 * the view that turns the TLS section of a questionnaire into a screenshot.
 */
const SslWatchlist = ({ workspaceSlug }: SslWatchlistProps) => {
  const watchlistQuery = useQuery({
    queryKey: ['ssl-watchlist'],
    queryFn: () => sslApi.watchlist(),
  });

  const snapshots = watchlistQuery.data ?? [];
  const widestThreshold = SSL_WARN_THRESHOLDS[0];
  const expiringSoon = snapshots.filter(
    (snapshot) => snapshot.daysRemaining !== null && snapshot.daysRemaining <= widestThreshold
  );

  return (
    <Card>
      <CardHeader className="gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle className="text-base font-semibold text-neutral-900">
            Certificate watchlist
          </CardTitle>
          {expiringSoon.length > 0 ? (
            <Badge
              variant="outline"
              className="border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
            >
              <ShieldAlert className="mr-1 size-3" />
              {expiringSoon.length} expiring within {widestThreshold}d
            </Badge>
          ) : null}
        </div>
        <CardDescription>
          Warnings escalate at {SSL_WARN_THRESHOLDS.join(', ')} days — the last two open an incident
          that can page the on-call.
        </CardDescription>
      </CardHeader>

      <CardContent>
        {watchlistQuery.isLoading ? (
          <div className="space-y-2">
            {[0, 1, 2].map((index) => (
              <div key={index} className="h-10 animate-pulse rounded-lg bg-neutral-100" />
            ))}
          </div>
        ) : snapshots.length === 0 ? (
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
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Monitor</TableHead>
                  <TableHead>Host</TableHead>
                  <TableHead>Issuer</TableHead>
                  <TableHead>Grade</TableHead>
                  <TableHead className="text-right">Expiry</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {snapshots.map((snapshot) => (
                  <TableRow key={snapshot.id}>
                    <TableCell className="font-medium">
                      <Link
                        href={`/${workspaceSlug}/monitors/${snapshot.monitorId}`}
                        className="transition-colors hover:text-primary"
                      >
                        {snapshot.monitor?.name ?? snapshot.host}
                      </Link>
                    </TableCell>
                    <TableCell className="text-neutral-600">{snapshot.host}</TableCell>
                    <TableCell className="max-w-[220px] truncate text-neutral-600">
                      {snapshot.issuer ?? '—'}
                    </TableCell>
                    <TableCell>
                      {snapshot.grade ? (
                        <Badge
                          variant="outline"
                          className={cn('border', sslGradeClass[snapshot.grade])}
                        >
                          {snapshot.grade}
                        </Badge>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge
                        variant="outline"
                        className={cn('border', sslExpiryClass(snapshot.daysRemaining))}
                      >
                        {formatDaysRemaining(snapshot.daysRemaining)}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export { SslWatchlist };

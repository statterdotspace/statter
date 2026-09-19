'use client';

import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@statter/ui/components/empty';

import { Activity } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@statter/ui/components/card';
import { Badge } from '@statter/ui/components/badge';
import { Skeleton } from '@statter/ui/components/skeleton';
import { formatDuration, formatUptime } from '@/entities/analytics';
import type { SloSummaryResponse } from '@/entities/analytics';

interface SloSummaryCardProps {
  data?: SloSummaryResponse;
  isLoading?: boolean;
}

export const SloSummaryCard = ({ data, isLoading }: SloSummaryCardProps) => {
  if (isLoading || !data) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>SLO / Error budget</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </CardContent>
      </Card>
    );
  }

  const sorted = [...data.monitors].sort((a, b) => b.errorBudgetBurnPct - a.errorBudgetBurnPct);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>SLO / Error budget</CardTitle>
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
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40">
              <tr>
                <th className="px-4 py-2 text-left font-medium">Monitor</th>
                <th className="px-4 py-2 text-right font-medium">Target</th>
                <th className="px-4 py-2 text-right font-medium">Actual</th>
                <th className="px-4 py-2 text-right font-medium">Downtime</th>
                <th className="px-4 py-2 text-right font-medium">Budget left</th>
                <th className="px-4 py-2 text-right font-medium">Burn</th>
              </tr>
            </thead>
            <tbody>
              {sorted.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">
                    <Empty>
                      <EmptyHeader>
                        <EmptyMedia variant="icon">
                          <Activity className="size-5" />
                        </EmptyMedia>
                        <EmptyTitle>No monitors yet</EmptyTitle>
                        <EmptyDescription>
                          Add a monitor to track uptime and error budgets.
                        </EmptyDescription>
                      </EmptyHeader>
                    </Empty>
                  </td>
                </tr>
              )}
              {sorted.map((m) => (
                <tr key={m.monitorId} className="border-b last:border-0">
                  <td className="px-4 py-2">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{m.monitorName}</span>
                      {m.isBreaching && (
                        <Badge variant="destructive" className="text-xs">
                          Breaching
                        </Badge>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-xs">
                    {formatUptime(m.sloTargetPct)}
                  </td>
                  <td
                    className={`px-4 py-2 text-right font-mono text-xs ${
                      m.isBreaching ? 'text-red-600' : 'text-emerald-600'
                    }`}
                  >
                    {formatUptime(m.actualUptimePct)}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-xs text-muted-foreground">
                    {formatDuration(m.downSeconds)}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-xs">
                    {formatDuration(m.errorBudgetRemainingSeconds)}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <BurnBar pct={m.errorBudgetBurnPct} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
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

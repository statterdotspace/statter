'use client';

import type { Monitor } from '@/entities';
import { useMonitorRegionStates, type RegionTone } from '@/features/monitor';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@statter/ui/components/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@statter/ui/components/card';

const toneDot: Record<RegionTone, string> = {
  up: 'bg-emerald-500',
  down: 'bg-rose-500',
  degraded: 'bg-amber-500',
  unknown: 'bg-neutral-300 dark:bg-neutral-600',
};

const toneChip: Record<RegionTone, string> = {
  up: 'border-neutral-200 dark:border-neutral-800',
  down: 'border-rose-200 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/40',
  degraded: 'border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40',
  unknown: 'border-dashed border-neutral-200 dark:border-neutral-800',
};

interface MonitorRegionsCardProps {
  monitor: Monitor;
}

/**
 * Where this monitor is checked from, and what each location currently sees —
 * one chip per region. The point of several regions is that one of them failing
 * alone is not an outage, so the confirmation count is spelled out as soon as
 * any region starts voting down.
 */
const MonitorRegionsCard = ({ monitor }: MonitorRegionsCardProps) => {
  const regions = useMonitorRegionStates(monitor.id);

  if (regions.isLoading || regions.chips.length === 0) return null;

  return (
    <Card size="sm">
      <CardHeader className="gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle>{regions.headline}</CardTitle>
          {regions.downCount > 0 ? (
            <Badge
              variant="outline"
              className={cn(
                'border',
                regions.isConfirmedDown
                  ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                  : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
              )}
            >
              {regions.downCount} / {regions.requiredConfirmations} confirmations
            </Badge>
          ) : null}
        </div>
        <CardDescription className="text-xs">{regions.summary}</CardDescription>
      </CardHeader>

      <CardContent>
        <div className="flex flex-wrap gap-2">
          {regions.chips.map((chip) => (
            <span
              key={chip.region}
              className={cn(
                'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs',
                toneChip[chip.tone]
              )}
            >
              <span className={cn('size-1.5 shrink-0 rounded-full', toneDot[chip.tone])} />
              <span className="font-medium">{chip.label}</span>
              <span className="text-neutral-500">{chip.detail}</span>
              {chip.failureNote ? (
                <span className="font-medium text-rose-600 dark:text-rose-400">
                  {chip.failureNote}
                </span>
              ) : null}
            </span>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

export { MonitorRegionsCard };

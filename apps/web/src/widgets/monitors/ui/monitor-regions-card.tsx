'use client';

import type { Monitor } from '@/entities';
import { useMonitorRegionStates, type RegionTone } from '@/features/monitor';
import { cn } from '@/shared/lib/utils';
import { DetailsSection } from '@/shared/ui/details-layout';

const toneDot: Record<RegionTone, string> = {
  up: 'bg-emerald-500',
  down: 'bg-rose-500',
  degraded: 'bg-amber-500',
  unknown: 'bg-muted-foreground/40',
};

const toneChip: Record<RegionTone, string> = {
  up: 'border-border',
  down: 'border-rose-200 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/40',
  degraded: 'border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40',
  unknown: 'border-dashed border-border',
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
    <DetailsSection
      title={
        <>
          {regions.headline}
          {regions.downCount > 0 ? (
            <span
              className={cn(
                'inline-flex h-5 items-center rounded-full border px-2 text-[11px] font-medium tabular-nums',
                regions.isConfirmedDown
                  ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                  : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
              )}
            >
              {regions.downCount} / {regions.requiredConfirmations} confirmations
            </span>
          ) : null}
        </>
      }
      description={regions.summary}
    >
      <div className="flex flex-wrap gap-1.5">
        {regions.chips.map((chip) => (
          <span
            key={chip.region}
            className={cn(
              'inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-xs',
              toneChip[chip.tone]
            )}
          >
            <span className={cn('size-1.5 shrink-0 rounded-full', toneDot[chip.tone])} />
            <span className="font-medium text-foreground">{chip.label}</span>
            <span className="text-muted-foreground">{chip.detail}</span>
            {chip.failureNote ? (
              <span className="font-medium text-rose-600 dark:text-rose-400">
                {chip.failureNote}
              </span>
            ) : null}
          </span>
        ))}
      </div>
    </DetailsSection>
  );
};

export { MonitorRegionsCard };

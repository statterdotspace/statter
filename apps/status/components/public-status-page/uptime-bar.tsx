'use client';

import { cn } from '@statter/ui/lib/utils';
import { formatInTimezone, UTC_TIMEZONE } from '@/lib/date';
import type { DailyUptimePoint } from '@/lib/status-page';

interface UptimeBarProps {
  history: DailyUptimePoint[];
  historyDays: number;
  isDark: boolean;
}

const segmentColor = (point: DailyUptimePoint | undefined): string => {
  if (!point || !point.hasData) return 'bg-neutral-300 dark:bg-neutral-700';
  if (point.uptimePct >= 99.9) return 'bg-emerald-500';
  if (point.uptimePct >= 99) return 'bg-amber-400';
  if (point.uptimePct >= 95) return 'bg-orange-500';
  return 'bg-rose-500';
};

const formatDowntime = (seconds: number): string => {
  if (seconds <= 0) return 'no downtime';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m down`;
  if (minutes > 0) return `${minutes}m down`;
  return `${Math.floor(seconds)}s down`;
};

/**
 * Buckets arrive aggregated by UTC day, so a segment is labelled by its UTC
 * calendar date — rendering it in another zone would name a neighbouring day.
 */
const dayLabel = (day: string): string => formatInTimezone(day, 'date', UTC_TIMEZONE);

/**
 * Daily uptime strip. Segments are laid out with flex so the bar always spans
 * the full width whether the page shows 30 days or a year.
 */
const UptimeBar = ({ history, historyDays, isDark }: UptimeBarProps) => {
  if (history.length === 0) return null;

  const oldest = history[0];
  const newest = history[history.length - 1];

  return (
    <div className="mt-2">
      <div className="flex h-7 items-stretch gap-[2px]">
        {history.map((point) => (
          <div
            key={point.day}
            className={cn('flex-1 rounded-[2px]', segmentColor(point))}
            title={`${dayLabel(point.day)} — ${point.hasData ? `${point.uptimePct.toFixed(2)}% (${formatDowntime(point.downtimeSeconds)})` : 'no data'}`}
          />
        ))}
      </div>

      <div
        className={cn(
          'mt-1 flex justify-between text-[11px]',
          isDark ? 'text-neutral-500' : 'text-neutral-400'
        )}
      >
        <span>{dayLabel(oldest.day)}</span>
        <span>{historyDays} days ago → today</span>
        <span>{dayLabel(newest.day)}</span>
      </div>
    </div>
  );
};

export { UptimeBar };

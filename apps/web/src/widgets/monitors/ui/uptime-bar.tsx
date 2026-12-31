import { subDays } from 'date-fns';
import type { MonitorDailyUptime } from '@/entities';
import { formatInTimezone, UTC_TIMEZONE } from '@/shared/lib/date';
import { cn } from '@/shared/lib/utils';
import { Tooltip, TooltipContent, TooltipTrigger } from '@statter/ui/components/tooltip';

type SegmentStatus = 'up' | 'degraded' | 'down' | 'nodata';

function segmentStatus(uptimePct: number): SegmentStatus {
  if (uptimePct >= 99.9) return 'up';
  if (uptimePct >= 95) return 'degraded';
  return 'down';
}

const segmentClass: Record<SegmentStatus, string> = {
  up: 'bg-emerald-500',
  degraded: 'bg-yellow-400',
  down: 'bg-rose-500',
  nodata: 'bg-muted',
};

const formatDowntime = (seconds: number): string => {
  if (seconds <= 0) return 'no downtime';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m down`;
  if (m > 0) return `${m}m down`;
  return `${Math.floor(seconds)}s down`;
};

interface UptimeBarProps {
  dailyUptime: MonitorDailyUptime[];
}

/**
 * The API aggregates checks into UTC days, so a slot is identified — and
 * labelled — by its UTC calendar date. Rendering a UTC bucket in the viewer's
 * zone would shift the label onto a neighbouring day, which is why this one
 * bar stays in UTC while every instant elsewhere follows the user's zone.
 */
const dayKey = (value: Date | string): string =>
  formatInTimezone(value, 'dateInput', UTC_TIMEZONE, '');

const UptimeBar = ({ dailyUptime }: UptimeBarProps) => {
  // Build a 30-slot array (oldest → newest), filling missing days with nodata.
  const today = new Date();

  const byDay = new Map(dailyUptime.map((d) => [dayKey(d.day), d]));

  const segments = Array.from({ length: 30 }, (_, i) => {
    const day = subDays(today, 29 - i);
    return { day, data: byDay.get(dayKey(day)) };
  });

  return (
    <div className="flex h-6 w-full items-stretch gap-[2px]">
      {segments.map(({ day, data }, i) => {
        const status: SegmentStatus =
          data && data.hasData ? segmentStatus(data.uptimePct) : 'nodata';
        const label = formatInTimezone(day, 'monthDay', UTC_TIMEZONE);
        const tooltip =
          data && data.hasData
            ? `${label} — ${data.uptimePct}% uptime (${formatDowntime(data.downtimeSeconds)})`
            : `${label} — no data`;

        return (
          <Tooltip key={i}>
            <TooltipTrigger
              render={
                <div
                  className={cn(
                    'min-w-1 flex-1 cursor-default rounded-[2px] transition-opacity hover:opacity-70',
                    segmentClass[status]
                  )}
                />
              }
            />
            <TooltipContent side="top">
              <p className="text-xs">{tooltip}</p>
            </TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
};

export { UptimeBar };

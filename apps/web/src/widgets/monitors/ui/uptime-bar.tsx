import type { MonitorDailyUptime } from '@/entities';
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
  nodata: 'bg-neutral-200',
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

const UptimeBar = ({ dailyUptime }: UptimeBarProps) => {
  // Build a 30-slot array (oldest → newest), filling missing days with nodata.
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const byDay = new Map(
    dailyUptime.map((d) => {
      const day = new Date(d.day);
      day.setHours(0, 0, 0, 0);
      return [day.getTime(), d];
    })
  );

  const segments = Array.from({ length: 30 }, (_, i) => {
    const day = new Date(today);
    day.setDate(today.getDate() - (29 - i));
    const data = byDay.get(day.getTime());
    return { day, data };
  });

  return (
    <div className="flex h-6 items-end gap-[2px]">
      {segments.map(({ day, data }, i) => {
        const status: SegmentStatus =
          data && data.hasData ? segmentStatus(data.uptimePct) : 'nodata';
        const label = day.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        const tooltip =
          data && data.hasData
            ? `${label} — ${data.uptimePct}% uptime (${formatDowntime(data.downtimeSeconds)})`
            : `${label} — no data`;

        return (
          <Tooltip key={i}>
            <TooltipTrigger>
              <div className={`h-6 w-2 cursor-default ${segmentClass[status]}`} />
            </TooltipTrigger>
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

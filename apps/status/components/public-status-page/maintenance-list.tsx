'use client';

import { Wrench } from 'lucide-react';
import { cn } from '@statter/ui/lib/utils';
import type { PublicMaintenance } from '@/lib/status-page';

interface MaintenanceListProps {
  windows: PublicMaintenance[];
  timezone: string;
  isDark: boolean;
}

const formatInZone = (value: string, timeZone: string): string => {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone,
    }).format(new Date(value));
  } catch {
    return new Date(value).toLocaleString();
  }
};

const describeSchedule = (window: PublicMaintenance, timezone: string): string => {
  if (window.recurrence === 'weekly') return 'Repeats weekly';
  if (window.recurrence === 'monthly') return 'Repeats monthly';

  const start = formatInZone(window.startsAt, timezone);
  return window.endsAt ? `${start} → ${formatInZone(window.endsAt, timezone)}` : start;
};

/**
 * Announced maintenance. Windows already in progress are listed first — that is
 * what a visitor arriving mid-window is trying to find out about.
 */
const MaintenanceList = ({ windows, timezone, isDark }: MaintenanceListProps) => {
  const sorted = [...windows].sort((a, b) => Number(b.isActive) - Number(a.isActive));

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold">Scheduled maintenance</h2>

      {sorted.map((window) => (
        <div
          key={window.id}
          className={cn(
            'flex items-start gap-3 rounded-xl border p-4',
            window.isActive
              ? 'border-blue-300 bg-blue-500/5'
              : isDark
                ? 'border-neutral-800 bg-neutral-900'
                : 'border-neutral-200 bg-white'
          )}
        >
          <Wrench className="mt-0.5 size-4 shrink-0 text-blue-500" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-2">
              <h3 className="text-sm font-medium">{window.name}</h3>
              {window.isActive ? (
                <span className="rounded-full bg-blue-500/10 px-2 py-0.5 text-[11px] font-medium text-blue-600">
                  In progress
                </span>
              ) : null}
            </div>
            <p className={cn('text-xs', isDark ? 'text-neutral-400' : 'text-neutral-500')}>
              {describeSchedule(window, timezone)}
            </p>
            {window.description ? (
              <p
                className={cn(
                  'mt-1 text-sm whitespace-pre-wrap',
                  isDark ? 'text-neutral-300' : 'text-neutral-700'
                )}
              >
                {window.description}
              </p>
            ) : null}
          </div>
        </div>
      ))}
    </section>
  );
};

export { MaintenanceList };

'use client';

import { Activity, CircleCheck, TriangleAlert } from 'lucide-react';
import type { Monitor } from '@/entities';
import { HeartbeatPingPanel, useHeartbeatStatus } from '@/features/monitor';
import { useDateFormatter } from '@/shared/lib/date';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@statter/ui/components/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@statter/ui/components/card';

interface MonitorHeartbeatCardProps {
  monitor: Monitor;
}

/**
 * Heartbeat-only panel on the monitor detail page: when the last ping arrived,
 * when the next one is expected, and the ping URL to wire a job up with.
 */
const MonitorHeartbeatCard = ({ monitor }: MonitorHeartbeatCardProps) => {
  const status = useHeartbeatStatus(monitor);
  const formatter = useDateFormatter();

  const stateBadge = status.isOverdue
    ? {
        label: 'Overdue',
        icon: TriangleAlert,
        className:
          'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-700 dark:bg-rose-950/50 dark:text-rose-300',
      }
    : status.hasPinged
      ? {
          label: 'Healthy',
          icon: CircleCheck,
          className:
            'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
        }
      : {
          label: 'Awaiting first ping',
          icon: Activity,
          className: 'border-neutral-200 bg-neutral-50 text-neutral-600',
        };

  const StateIcon = stateBadge.icon;

  return (
    <Card>
      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle className="text-base font-semibold">Heartbeat</CardTitle>
          <Badge variant="outline" className={cn('gap-1 border', stateBadge.className)}>
            <StateIcon className="size-3.5" />
            {stateBadge.label}
          </Badge>
          {status.scheduleLabel ? (
            <Badge variant="outline" className="border-neutral-200 font-mono text-neutral-600">
              {status.scheduleLabel}
            </Badge>
          ) : null}
        </div>
        <CardDescription>
          A dead man&apos;s switch — an incident opens when a ping fails to arrive in time.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
          <Stat label="Last ping" value={formatter.dateTime(status.lastPingAt, 'Never')} />
          <Stat
            label="Next expected"
            value={status.isCron ? 'per cron' : formatter.dateTime(status.nextExpectedAt, '—')}
          />
          <Stat label="Grace" value={`${status.gracePeriodSeconds}s`} />
        </div>

        <HeartbeatPingPanel config={status.config} />
      </CardContent>
    </Card>
  );
};

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="flex flex-col gap-0.5">
    <span className="text-xs font-medium tracking-wide text-neutral-500 uppercase">{label}</span>
    <span className="font-medium text-neutral-900 dark:text-neutral-100">{value}</span>
  </div>
);

export { MonitorHeartbeatCard };

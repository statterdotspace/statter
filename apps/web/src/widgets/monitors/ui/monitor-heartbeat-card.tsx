'use client';

import { CalendarClock, History, Hourglass } from 'lucide-react';
import type { Monitor } from '@/entities';
import { HeartbeatPingPanel, useHeartbeatStatus } from '@/features/monitor';
import { useDateFormatter } from '@/shared/lib/date';
import { DetailsSection } from '@/shared/ui/details-layout';
import { StatusDot, type StatusDotMeta } from '@/shared/ui/list-meta';
import { PropertyList, PropertyRow } from '@/shared/ui/property-list';

interface MonitorHeartbeatCardProps {
  monitor: Monitor;
}

/**
 * Heartbeat-only section on the monitor detail page: when the last ping arrived,
 * when the next one is expected, and the ping URL to wire a job up with.
 */
const MonitorHeartbeatCard = ({ monitor }: MonitorHeartbeatCardProps) => {
  const status = useHeartbeatStatus(monitor);
  const formatter = useDateFormatter();

  const state: StatusDotMeta = status.isOverdue
    ? { label: 'Overdue', dotClass: 'bg-destructive', textClass: 'text-destructive' }
    : status.hasPinged
      ? { label: 'Healthy', dotClass: 'bg-emerald-500', textClass: 'text-muted-foreground' }
      : {
          label: 'Awaiting first ping',
          dotClass: 'bg-muted-foreground/40',
          textClass: 'text-muted-foreground',
        };

  return (
    <DetailsSection
      title={
        <>
          Heartbeat
          <StatusDot meta={state} pulse={status.isOverdue} />
          {status.scheduleLabel ? (
            <span className="inline-flex h-5 items-center rounded-md border border-border bg-muted/60 px-1.5 font-mono text-[11px] font-normal text-muted-foreground">
              {status.scheduleLabel}
            </span>
          ) : null}
        </>
      }
      description={
        <>A dead man&apos;s switch — an incident opens when a ping fails to arrive in time.</>
      }
    >
      <PropertyList className="-mx-2 sm:max-w-md">
        <PropertyRow label="Last ping" icon={History}>
          <span className="truncate tabular-nums">
            {formatter.dateTime(status.lastPingAt, 'Never')}
          </span>
        </PropertyRow>
        <PropertyRow label="Next expected" icon={CalendarClock}>
          <span className="truncate tabular-nums">
            {status.isCron ? 'per cron' : formatter.dateTime(status.nextExpectedAt, '—')}
          </span>
        </PropertyRow>
        <PropertyRow label="Grace" icon={Hourglass}>
          <span className="truncate tabular-nums">{status.gracePeriodSeconds}s</span>
        </PropertyRow>
      </PropertyList>

      <HeartbeatPingPanel config={status.config} />
    </DetailsSection>
  );
};

export { MonitorHeartbeatCard };

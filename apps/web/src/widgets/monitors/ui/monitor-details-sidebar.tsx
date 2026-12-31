'use client';

import {
  Activity,
  CalendarClock,
  CalendarPlus,
  CircleDot,
  Gauge,
  Globe,
  History,
  Layers,
  MapPin,
  Repeat,
  Tag,
  Target,
  Timer,
  UserRound,
  Zap,
} from 'lucide-react';
import type { Monitor } from '@/entities';
import { MonitorTypeIcon } from '@/entities/monitor';
import { cn } from '@/shared/lib/utils';
import { CollapsedList, RelativeTime, StatusDot, UserBadge } from '@/shared/ui/list-meta';
import { PropertyList, PropertyRow, PropertySection } from '@/shared/ui/property-list';
import { useMonitorDetailsView } from '../model/use-monitor-details-view';

interface MonitorDetailsSidebarProps {
  monitor: Monitor;
}

const Muted = ({ children }: { children: React.ReactNode }) => (
  <span className="truncate text-muted-foreground">{children}</span>
);

/**
 * The monitor's property panel: what it checks, how often and from where,
 * what counts as broken, and its bookkeeping. Read-only — editing goes
 * through the monitor form.
 */
const MonitorDetailsSidebar = ({ monitor }: MonitorDetailsSidebarProps) => {
  const view = useMonitorDetailsView(monitor);

  return (
    <div className="space-y-5">
      <PropertySection title="Properties">
        <PropertyList>
          <PropertyRow label="Status" icon={CircleDot}>
            <StatusDot meta={view.healthMeta} pulse={view.health === 'down'} />
          </PropertyRow>
          <PropertyRow label="Type" icon={Layers}>
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <MonitorTypeIcon type={monitor.type} className="size-3.5 text-muted-foreground" />
              <span className="truncate">{view.typeLabel}</span>
            </span>
          </PropertyRow>
          <PropertyRow label={view.isUrlTarget ? 'URL' : 'Target'} icon={Target}>
            {view.target ? (
              view.isUrlTarget ? (
                <a
                  href={view.target}
                  target="_blank"
                  rel="noreferrer"
                  title={view.target}
                  className="truncate text-foreground transition-colors hover:text-primary hover:underline"
                >
                  {view.target}
                </a>
              ) : (
                <span className="truncate font-mono text-xs" title={view.target}>
                  {view.target}
                </span>
              )
            ) : (
              <Muted>—</Muted>
            )}
          </PropertyRow>
          {monitor.type !== 'heartbeat' ? (
            <PropertyRow label="Regions" icon={MapPin}>
              <CollapsedList
                items={view.regionLabels}
                visible={view.regionLabels.length}
                className="flex-wrap py-1"
              />
            </PropertyRow>
          ) : null}
          <PropertyRow label="Environment" icon={Globe}>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden className={cn('size-2 rounded-full', view.environment.dotClass)} />
              {view.environment.label}
            </span>
          </PropertyRow>
          <PropertyRow label="Tags" icon={Tag}>
            <CollapsedList items={view.tags} visible={2} />
          </PropertyRow>
        </PropertyList>
      </PropertySection>

      <PropertySection title="Check" className="border-t border-border pt-4">
        <PropertyList>
          <PropertyRow label="Interval" icon={Repeat}>
            <span className="truncate tabular-nums">{view.intervalLabel}</span>
          </PropertyRow>
          {monitor.type !== 'heartbeat' ? (
            <PropertyRow label="Timeout" icon={Timer}>
              <span className="truncate tabular-nums">{view.timeoutLabel}</span>
            </PropertyRow>
          ) : null}
          <PropertyRow label="Thresholds" icon={Activity}>
            <span className="truncate tabular-nums" title={view.thresholdsLabel}>
              {view.thresholdsLabel}
            </span>
          </PropertyRow>
          <PropertyRow label="SLO target" icon={Gauge}>
            <span className="truncate tabular-nums">{monitor.sloTargetPct}%</span>
          </PropertyRow>
          {view.latencyBudgetLabel ? (
            <PropertyRow label="Latency budget" icon={Zap}>
              <span className="truncate tabular-nums" title={view.latencyBudgetHint}>
                {view.latencyBudgetLabel}
              </span>
            </PropertyRow>
          ) : null}
          <PropertyRow label="Last check" icon={History}>
            {view.lastCheck ? (
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <RelativeTime relative={view.lastCheck.relative} exact={view.lastCheck.exact} />
                {view.lastLatencyLabel ? (
                  <span className="text-xs text-muted-foreground tabular-nums">
                    · {view.lastLatencyLabel}
                  </span>
                ) : null}
              </span>
            ) : (
              <Muted>Never</Muted>
            )}
          </PropertyRow>
        </PropertyList>
      </PropertySection>

      <PropertySection title="Details" className="border-t border-border pt-4">
        <PropertyList>
          <PropertyRow label="Created" icon={CalendarPlus}>
            <RelativeTime relative={view.createdRelative} exact={view.createdExact} />
          </PropertyRow>
          {view.creator ? (
            <PropertyRow label="Created by" icon={UserRound}>
              <UserBadge user={view.creator} />
            </PropertyRow>
          ) : null}
          <PropertyRow label="Updated" icon={CalendarClock}>
            <span className="truncate tabular-nums">{view.updatedExact}</span>
          </PropertyRow>
        </PropertyList>
      </PropertySection>
    </div>
  );
};

export { MonitorDetailsSidebar };

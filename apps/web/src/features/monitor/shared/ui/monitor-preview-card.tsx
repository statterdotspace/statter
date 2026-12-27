'use client';

import type { ReactNode } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { Gauge, MapPin, Timer, TriangleAlert } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@statter/ui/lib/utils';
import {
  getMonitorTarget,
  monitorEnvironmentLabel,
  monitorRegionLabel,
  monitorTypeLabel,
} from '@/entities/monitor';
import type { MonitorConfig } from '@/entities';
import type { MonitorFormValues } from '../model/types';
import { MonitorTypeIcon } from '@/entities/monitor';
import { useMonitorRegionCapabilities } from '../model/use-monitor-region-capabilities';
import { MonitorTypeScene } from './monitor-type-scene';

interface MonitorPreviewCardProps {
  form: UseFormReturn<MonitorFormValues>;
}

const formatSeconds = (seconds: number | undefined): string => {
  if (!seconds || Number.isNaN(seconds)) return '—';
  if (seconds % 3600 === 0) return `${seconds / 3600}h`;
  if (seconds % 60 === 0) return `${seconds / 60}m`;
  return `${seconds}s`;
};

const Row = ({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) => (
  <li className="flex items-start gap-2.5 text-xs leading-relaxed text-muted-foreground">
    <span className="mt-px flex size-5 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
      <Icon className="size-3" aria-hidden />
    </span>
    <span className="min-w-0 pt-0.5">{children}</span>
  </li>
);

const MonitorPreviewCard = ({ form }: MonitorPreviewCardProps) => {
  const type = form.watch('type');
  const name = form.watch('name');
  const url = form.watch('url');
  const config = form.watch('config');
  const regions = form.watch('regions') ?? [];
  const environment = form.watch('environment') ?? 'production';
  const intervalSeconds = form.watch('intervalSeconds');
  const failureThreshold = form.watch('failureThreshold');
  const latencyBudget = form.watch('latencyBudget');

  const regionCapabilities = useMonitorRegionCapabilities();
  const isHeartbeat = type === 'heartbeat';
  const target = getMonitorTarget({ type, url, config: (config ?? null) as MonitorConfig | null });
  const confirmations = regionCapabilities.confirmationsFor(regions.length);

  return (
    <div className="relative isolate flex flex-col overflow-hidden rounded-xl border border-border bg-muted/30">
      <div className="relative">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_70%_70%_at_50%_45%,var(--background),transparent_80%)]"
        />
        <MonitorTypeScene type={type} regionCount={regions.length} className="px-2 pt-8" />

        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          <span className="inline-flex h-6 items-center gap-1.5 rounded-md bg-background px-2 text-xs font-medium text-foreground ring-1 ring-border">
            <MonitorTypeIcon type={type} className="size-3.5 text-muted-foreground" />
            {monitorTypeLabel[type]}
          </span>
          <span className="inline-flex h-6 items-center rounded-md bg-background px-2 text-xs font-medium text-muted-foreground ring-1 ring-border">
            {monitorEnvironmentLabel[environment]}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-border bg-background/80 p-4">
        <div className="min-w-0">
          <p
            className={cn(
              'truncate text-sm font-medium',
              name ? 'text-foreground' : 'text-muted-foreground'
            )}
          >
            {name || 'Untitled monitor'}
          </p>
          <p className="truncate font-mono text-xs text-muted-foreground">
            {target || 'No target yet'}
          </p>
        </div>

        <ul className="flex flex-col gap-1.5">
          {isHeartbeat ? (
            <Row icon={Timer}>
              Waiting for a ping {target ? `(${target.toLowerCase()})` : 'on the schedule above'}
            </Row>
          ) : (
            <>
              <Row icon={Timer}>Checked every {formatSeconds(intervalSeconds)}</Row>
              <Row icon={MapPin}>
                {regions.length > 0
                  ? `From ${regions.map(monitorRegionLabel).join(', ')}`
                  : 'No region selected'}
              </Row>
            </>
          )}

          <Row icon={TriangleAlert}>
            {isHeartbeat
              ? 'An incident opens as soon as a ping is missed'
              : regions.length > 1
                ? `An incident opens after ${failureThreshold} failed checks, once ${confirmations} of ${regions.length} regions agree`
                : `An incident opens after ${failureThreshold} failed checks`}
          </Row>

          {latencyBudget?.enabled ? (
            <Row icon={Gauge}>
              Also opens when p{latencyBudget.percentile} stays over {latencyBudget.thresholdMs}ms
              for {latencyBudget.forConsecutiveChecks} checks
            </Row>
          ) : null}
        </ul>
      </div>
    </div>
  );
};

export { MonitorPreviewCard };

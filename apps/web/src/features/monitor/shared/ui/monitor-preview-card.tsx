'use client';

import type { ReactNode } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { Gauge, MapPin, Timer, TriangleAlert } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@statter/ui/lib/utils';
import { getMonitorTarget, monitorEnvironmentLabel, monitorTypeLabel } from '@/entities/monitor';
import type { MonitorConfig } from '@/entities';
import { FlickeringGrid } from '@/shared/ui/flickering-grid';
import type { MonitorFormValues } from '../model/types';
import { MonitorTypeIcon } from './monitor-type-icon';
import { useMonitorRegionCapabilities } from '../model/use-monitor-region-capabilities';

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
  <div className="flex items-start justify-center gap-2 text-xs leading-relaxed text-balance text-muted-foreground">
    <Icon className="mt-0.5 size-3.5 shrink-0" aria-hidden />
    <span className="min-w-0">{children}</span>
  </div>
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
    <div className="relative isolate flex flex-col items-center gap-3 overflow-hidden rounded-xl border border-border bg-muted/40 p-4 text-center">
      <FlickeringGrid
        className="pointer-events-none absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_65%_55%_at_50%_50%,transparent_10%,black_95%)]"
        squareSize={2}
        gridGap={2}
        flickerChance={0.5}
        maxOpacity={0.3}
        color="rgb(118, 118, 118)"
        aria-hidden
      />

      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_90%_85%_at_50%_50%,var(--background),transparent_75%)]"
      />

      <div className="flex items-center justify-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-md bg-background px-2 py-1 h-7 text-xs font-medium text-foreground ring-1 ring-border">
          <MonitorTypeIcon type={type} className="size-3.5 text-muted-foreground" />
          {monitorTypeLabel[type]}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-md bg-background px-2 py-1 h-7 text-xs font-medium text-foreground ring-1 ring-border">
          {monitorEnvironmentLabel[environment]}
        </span>
      </div>

      <div className="w-full min-w-0">
        <p
          className={cn(
            'truncate text-sm font-medium',
            name ? 'text-foreground' : 'text-muted-foreground'
          )}
        >
          {name || 'Untitled monitor'}
        </p>
        <p className="truncate text-xs text-muted-foreground">{target || 'No target yet'}</p>
      </div>

      <div className="flex w-full flex-col items-center gap-1.5 pt-3">
        {isHeartbeat ? (
          <Row icon={Timer}>
            Waiting for a ping {target ? `(${target.toLowerCase()})` : 'on the schedule above'}
          </Row>
        ) : (
          <>
            <Row icon={Timer}>Checked every {formatSeconds(intervalSeconds)}</Row>
            <Row icon={MapPin}>
              {regions.length > 0
                ? `From ${regions.map((region) => region.toUpperCase()).join(', ')}`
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
            Also opens when p{latencyBudget.percentile} stays over {latencyBudget.thresholdMs}ms for{' '}
            {latencyBudget.forConsecutiveChecks} checks
          </Row>
        ) : null}
      </div>
    </div>
  );
};

export { MonitorPreviewCard };

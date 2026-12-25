'use client';

import type { ReactNode } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { BellOff, CalendarClock, Layers, Megaphone } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { CreateMaintenanceWindowForm } from '@/entities/maintenance-window';
import { cn } from '@/shared/lib/utils';
import { StatusDot } from '@/shared/ui/list-meta';
import { useMaintenancePreview } from '../model/use-maintenance-preview';
import { MaintenanceScene } from './maintenance-scene';

interface MaintenancePreviewCardProps {
  form: UseFormReturn<CreateMaintenanceWindowForm>;
}

const Row = ({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) => (
  <li className="flex items-start gap-2.5 text-xs leading-relaxed text-muted-foreground">
    <span className="mt-px flex size-5 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
      <Icon className="size-3" aria-hidden />
    </span>
    <span className="min-w-0 pt-0.5">{children}</span>
  </li>
);

const MaintenancePreviewCard = ({ form }: MaintenancePreviewCardProps) => {
  const preview = useMaintenancePreview(form);

  return (
    <div className="relative isolate flex flex-col overflow-hidden rounded-xl border border-border bg-muted/30">
      <div className="relative">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_70%_70%_at_50%_45%,var(--background),transparent_80%)]"
        />
        <MaintenanceScene {...preview.scene} className="px-2 pt-8" />

        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          <span className="inline-flex h-6 items-center rounded-md bg-background px-2 ring-1 ring-border">
            <StatusDot meta={preview.phaseMeta} pulse={preview.phase === 'in_progress'} />
          </span>
          <span className="inline-flex h-6 items-center gap-1.5 rounded-md bg-background px-2 text-xs font-medium text-muted-foreground ring-1 ring-border">
            <preview.RecurrenceIcon className="size-3.5" aria-hidden />
            {preview.recurrenceLabel}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-border bg-background/80 p-4">
        <div className="min-w-0">
          <p
            className={cn(
              'truncate text-sm font-medium',
              preview.name ? 'text-foreground' : 'text-muted-foreground'
            )}
          >
            {preview.name || 'Untitled window'}
          </p>
          <p className="line-clamp-2 text-xs text-muted-foreground">
            {preview.description || 'No description'}
          </p>
        </div>

        <ul className="flex flex-col gap-1.5">
          <Row icon={CalendarClock}>
            {preview.schedule}
            <span className="text-muted-foreground/70"> · {preview.timezone}</span>
          </Row>
          <Row icon={Layers}>{preview.scopeLabel}</Row>
          <Row icon={BellOff}>
            Checks keep running; incidents and alerts are held back
            {preview.isWorkspaceWide ? ' for every monitor' : ' for this monitor'}
          </Row>
          <Row icon={Megaphone}>
            {preview.publishToStatusPages
              ? 'Announced on status pages that list the affected monitors'
              : 'Not shown on status pages'}
          </Row>
        </ul>
      </div>
    </div>
  );
};

export { MaintenancePreviewCard };

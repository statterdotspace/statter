'use client';

import { Gauge, ListChecks, ShieldCheck, Waypoints } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@statter/ui/lib/utils';
import { Tooltip, TooltipContent, TooltipTrigger } from '@statter/ui/components/tooltip';
import type { MonitorPanelId } from '../model/monitor-form-panels';
import type { MonitorPanelState } from '../model/use-monitor-form-panels';

const iconByPanel: Record<MonitorPanelId, LucideIcon> = {
  check: ListChecks,
  reliability: ShieldCheck,
  latency: Gauge,
  dependency: Waypoints,
};

interface MonitorSettingsBarProps {
  panels: MonitorPanelState[];
  onOpen: (id: MonitorPanelId) => void;
}

const MonitorSettingsBar = ({ panels, onOpen }: MonitorSettingsBarProps) => (
  <div className="flex flex-wrap items-center gap-2">
    {panels.map((panel) => {
      const Icon = iconByPanel[panel.id];
      return (
        <Tooltip key={panel.id}>
          <TooltipTrigger
            render={
              <button
                type="button"
                onClick={() => onOpen(panel.id)}
                data-configured={panel.isConfigured || undefined}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs font-medium text-muted-foreground shadow-xs transition-colors outline-none',
                  'hover:bg-accent hover:text-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
                  'data-configured:border-foreground/20 data-configured:bg-foreground/5 data-configured:text-foreground'
                )}
              />
            }
          >
            <Icon className="size-3.5" aria-hidden />
            {panel.label}
            {panel.isConfigured ? (
              <span aria-hidden className="ml-0.5 size-1.5 rounded-full bg-emerald-500" />
            ) : null}
          </TooltipTrigger>
          <TooltipContent side="top">{panel.summary || panel.label}</TooltipContent>
        </Tooltip>
      );
    })}
  </div>
);

export { MonitorSettingsBar };

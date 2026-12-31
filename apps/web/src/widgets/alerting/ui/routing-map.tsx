'use client';

import { Maximize2, Minimize2, Workflow } from 'lucide-react';
import type { EscalationPolicy } from '@/entities/escalation-policy';
import type { NotificationConfig } from '@/entities/notification';
import type { NotificationRule } from '@/entities/notification-rule';
import type { OnCallSchedule } from '@/entities/on-call-schedule';
import { AlertingFlow } from '@/features/alerting';
import { cn } from '@/shared/lib/utils';
import { Button } from '@statter/ui/components/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@statter/ui/components/tooltip';
import { useRoutingMap } from '../model/use-routing-map';
import type { AlertingSection } from '../model/sections';

interface RoutingMapProps {
  rules: NotificationRule[];
  policies: EscalationPolicy[];
  notifications: NotificationConfig[];
  schedules: OnCallSchedule[];
  onOpenSection: (section: AlertingSection) => void;
}

/** The whole configuration as a read-only map; a click on a box opens what it stands for. */
const RoutingMap = ({
  rules,
  policies,
  notifications,
  schedules,
  onOpenSection,
}: RoutingMapProps) => {
  const { expanded, toggleExpanded, fitSignal, onNodeSelect } = useRoutingMap(onOpenSection);

  return (
    <section
      aria-labelledby="routing-map-title"
      className={cn(
        'flex flex-col overflow-hidden border-border bg-background',
        expanded ? 'fixed inset-0 z-50' : 'rounded-lg border'
      )}
    >
      <header className="flex items-center gap-3 border-b border-border px-4 py-2.5">
        <Workflow className="size-4 text-muted-foreground" aria-hidden />
        <div className="min-w-0 flex-1">
          <h2 id="routing-map-title" className="text-sm font-medium text-foreground">
            Routing map
          </h2>
          <p className="truncate text-xs text-muted-foreground">
            Rules from top to bottom, the channels they notify and the policies they escalate to.
            Click a box to edit it.
          </p>
        </div>
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={expanded ? 'Exit full screen' : 'Full screen'}
                onClick={toggleExpanded}
              />
            }
          >
            {expanded ? <Minimize2 /> : <Maximize2 />}
          </TooltipTrigger>
          <TooltipContent>{expanded ? 'Exit full screen (Esc)' : 'Full screen'}</TooltipContent>
        </Tooltip>
      </header>

      <div className={cn(expanded ? 'min-h-0 flex-1' : 'h-[clamp(18rem,42vh,28rem)]')}>
        <AlertingFlow
          rules={rules}
          policies={policies}
          notifications={notifications}
          schedules={schedules}
          fitSignal={fitSignal}
          onNodeSelect={onNodeSelect}
        />
      </div>
    </section>
  );
};

export { RoutingMap };

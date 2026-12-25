'use client';

import type { ReactNode } from 'react';
import { BellRing, BellOff, Layers, MessageSquareText } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  INCIDENT_IMPACT_CLASS,
  INCIDENT_IMPACT_LABEL,
  INCIDENT_STATUS_DESCRIPTION,
  INCIDENT_STATUS_ICON,
  INCIDENT_STATUS_LABEL,
  type StatusPageIncidentImpact,
  type StatusPageIncidentStatus,
} from '@/entities/status-page';
import { cn } from '@/shared/lib/utils';
import { IncidentStageScene } from './incident-stage-scene';

interface IncidentPreviewCardProps {
  title: string;
  status: StatusPageIncidentStatus;
  impact: StatusPageIncidentImpact;
  body: string;
  componentNames: string[];
  notifySubscribers: boolean;
}

const Row = ({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) => (
  <li className="flex items-start gap-2.5 text-xs leading-relaxed text-muted-foreground">
    <span className="mt-px flex size-5 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
      <Icon className="size-3" aria-hidden />
    </span>
    <span className="min-w-0 pt-0.5">{children}</span>
  </li>
);

/** What the status page will show once this goes out, next to the form that shapes it. */
const IncidentPreviewCard = ({
  title,
  status,
  impact,
  body,
  componentNames,
  notifySubscribers,
}: IncidentPreviewCardProps) => {
  const StageIcon = INCIDENT_STATUS_ICON[status];

  return (
    <div className="relative isolate flex flex-col overflow-hidden rounded-xl border border-border bg-muted/30">
      <div className="relative">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_70%_70%_at_50%_45%,var(--background),transparent_80%)]"
        />
        <IncidentStageScene
          status={status}
          impact={impact}
          componentCount={componentNames.length}
          className="px-2 pt-8"
        />

        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          <span className="inline-flex h-6 items-center gap-1.5 rounded-md bg-background px-2 text-xs font-medium text-foreground ring-1 ring-border">
            <StageIcon className="size-3.5 text-muted-foreground" aria-hidden />
            {INCIDENT_STATUS_LABEL[status]}
          </span>
          <span
            className={cn(
              'inline-flex h-6 items-center rounded-md px-2 text-xs font-medium ring-1 ring-border',
              INCIDENT_IMPACT_CLASS[impact]
            )}
          >
            {INCIDENT_IMPACT_LABEL[impact]}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-border bg-background/80 p-4">
        <div className="min-w-0">
          <p
            className={cn(
              'truncate text-sm font-medium',
              title ? 'text-foreground' : 'text-muted-foreground'
            )}
          >
            {title || 'Untitled incident'}
          </p>
          <p className="text-xs text-muted-foreground">{INCIDENT_STATUS_DESCRIPTION[status]}</p>
        </div>

        <ul className="flex flex-col gap-1.5">
          <Row icon={Layers}>
            {componentNames.length === 0
              ? 'No components marked as affected'
              : componentNames.length <= 2
                ? componentNames.join(', ')
                : `${componentNames.slice(0, 2).join(', ')} +${componentNames.length - 2} more`}
          </Row>
          <Row icon={MessageSquareText}>
            <span className="line-clamp-2">{body || 'No update text yet'}</span>
          </Row>
          <Row icon={notifySubscribers ? BellRing : BellOff}>
            {notifySubscribers ? 'Subscribers are notified' : 'Posted quietly, nobody is notified'}
          </Row>
        </ul>
      </div>
    </div>
  );
};

export { IncidentPreviewCard };

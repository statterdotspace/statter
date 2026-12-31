'use client';

import { ExternalLink, History, Timer } from 'lucide-react';
import type { Monitor } from '@/entities';
import { MonitorTypeIcon } from '@/entities/monitor';
import { RelativeTime, StatusDot } from '@/shared/ui/list-meta';
import { useMonitorDetailsView } from '../model/use-monitor-details-view';

interface MonitorDetailsSummaryCardProps {
  monitor: Monitor;
}

/**
 * The top of the monitor page: the name as the title and one quiet line with
 * the current state, type, target, cadence and the latest result.
 */
const MonitorDetailsSummaryCard = ({ monitor }: MonitorDetailsSummaryCardProps) => {
  const view = useMonitorDetailsView(monitor);

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <h1 className="text-2xl leading-tight font-semibold tracking-tight break-words text-foreground">
          {monitor.name}
        </h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <StatusDot meta={view.healthMeta} pulse={view.health === 'down'} />
          <span className="inline-flex items-center gap-1.5">
            <MonitorTypeIcon type={monitor.type} className="size-3.5" />
            {view.typeLabel}
          </span>
          {view.target ? (
            view.isUrlTarget ? (
              <a
                href={view.target}
                target="_blank"
                rel="noreferrer"
                title={view.target}
                className="inline-flex min-w-0 max-w-full items-center gap-1 transition-colors hover:text-foreground hover:underline"
              >
                <span className="truncate">{view.target}</span>
                <ExternalLink className="size-3 shrink-0" />
              </a>
            ) : (
              <span className="truncate font-mono" title={view.target}>
                {view.target}
              </span>
            )
          ) : null}
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Timer className="size-3.5" aria-hidden />
            {view.intervalLabel}
          </span>
          {view.lastCheck ? (
            <span className="inline-flex items-center gap-1.5">
              <History className="size-3.5" aria-hidden />
              Checked{' '}
              <RelativeTime relative={view.lastCheck.relative} exact={view.lastCheck.exact} />
            </span>
          ) : null}
        </div>
      </div>

      {monitor.description ? (
        <p className="text-sm leading-relaxed whitespace-pre-wrap break-words text-foreground">
          {monitor.description}
        </p>
      ) : null}
    </div>
  );
};

export { MonitorDetailsSummaryCard };

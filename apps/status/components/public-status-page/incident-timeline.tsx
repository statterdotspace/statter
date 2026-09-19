'use client';

import { cn } from '@statter/ui/lib/utils';
import type { PublicIncident } from '@/lib/status-page';
import { INCIDENT_IMPACT_LABEL, INCIDENT_STATUS_LABEL } from '@/lib/status-page';

interface IncidentTimelineProps {
  incident: PublicIncident;
  timezone: string;
  isDark: boolean;
}

/** Formats in the page's configured timezone, falling back to the browser's. */
const formatInZone = (value: string, timeZone: string): string => {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone,
    }).format(new Date(value));
  } catch {
    return new Date(value).toLocaleString();
  }
};

const IMPACT_ACCENT: Record<PublicIncident['impact'], string> = {
  none: 'border-l-neutral-400',
  minor: 'border-l-amber-500',
  major: 'border-l-orange-500',
  critical: 'border-l-rose-500',
};

const IncidentTimeline = ({ incident, timezone, isDark }: IncidentTimelineProps) => (
  <article
    className={cn(
      'rounded-xl border border-l-4 p-4',
      IMPACT_ACCENT[incident.impact],
      isDark ? 'border-neutral-800 bg-neutral-900' : 'border-neutral-200 bg-white'
    )}
  >
    <header className="flex flex-wrap items-baseline justify-between gap-2">
      <h3 className="text-sm font-semibold">{incident.title}</h3>
      <span className={cn('text-xs', isDark ? 'text-neutral-400' : 'text-neutral-500')}>
        {INCIDENT_IMPACT_LABEL[incident.impact]} · {INCIDENT_STATUS_LABEL[incident.status]}
      </span>
    </header>

    <ol className="mt-3 flex flex-col gap-3">
      {incident.updates.map((update) => (
        <li key={update.id} className="text-sm">
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="font-medium">{INCIDENT_STATUS_LABEL[update.status]}</span>
            <time
              className={cn('text-xs', isDark ? 'text-neutral-500' : 'text-neutral-400')}
              dateTime={update.createdAt}
            >
              {formatInZone(update.createdAt, timezone)}
            </time>
          </div>
          <p
            className={cn(
              'mt-0.5 whitespace-pre-wrap',
              isDark ? 'text-neutral-300' : 'text-neutral-700'
            )}
          >
            {update.body}
          </p>
        </li>
      ))}
    </ol>

    <footer
      className={cn('mt-3 text-xs', isDark ? 'text-neutral-500' : 'text-neutral-400')}
    >
      Started {formatInZone(incident.startedAt, timezone)}
      {incident.resolvedAt ? ` · resolved ${formatInZone(incident.resolvedAt, timezone)}` : ''}
    </footer>
  </article>
);

export { IncidentTimeline };

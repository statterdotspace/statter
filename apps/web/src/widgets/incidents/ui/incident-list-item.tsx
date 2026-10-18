import Link from 'next/link';
import { AlertCircle, CheckCircle2, Clock, Globe, Link2, ShieldCheck } from 'lucide-react';
import {
  incidentCauseClass,
  incidentSeverityClass,
  incidentSeverityLabel,
  incidentStatusClass,
  incidentTriggerClass,
  incidentTriggerLabel,
  type Incident,
  type IncidentStatus,
} from '@/entities/incident';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@statter/ui/components/badge';

interface IncidentListItemProps {
  incident: Incident;
  workspaceSlug: string;
}

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString('uk-UA', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

const formatDuration = (start: string, end: string | null) => {
  if (!end) return 'Ongoing';
  const ms = new Date(end).getTime() - new Date(start).getTime();
  const minutes = Math.floor(ms / 60000);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (hours < 24) return `${hours}h ${remainingMinutes}m`;
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h`;
};

const IncidentListItem = ({ incident, workspaceSlug }: IncidentListItemProps) => {
  const isOpen = incident.status === 'open';

  return (
    <div className="p-2 bg-zinc-50 border border-neutral-200 rounded-xl">
      <Link
        href={`/${workspaceSlug}/monitors/${incident.monitorId}/incidents/${incident.id}`}
        className="group block rounded-xl px-4 py-3 transition-colors shadow-md shadow-foreground/7.5 bg-background"
      >
        <div className="flex flex-wrap items-center gap-2">
          {isOpen ? (
            <AlertCircle className="size-4 text-rose-500" />
          ) : (
            <CheckCircle2 className="size-4 text-emerald-500" />
          )}
          <p className="truncate text-base leading-tight font-semibold text-neutral-900 transition-colors group-hover:text-primary">
            {incident.monitor.name}
          </p>
          <Badge
            variant="outline"
            className={cn(
              'capitalize border',
              incidentStatusClass[incident.status as IncidentStatus]
            )}
          >
            {incident.status}
          </Badge>
          <Badge
            variant="outline"
            className={cn('border', incidentSeverityClass[incident.severity])}
          >
            {incidentSeverityLabel[incident.severity]}
          </Badge>
          <Badge variant="outline" className={cn('border', incidentTriggerClass[incident.trigger])}>
            {incidentTriggerLabel[incident.trigger]}
          </Badge>
          <Badge
            variant="outline"
            className={cn('capitalize border', incidentCauseClass[incident.cause])}
          >
            {incident.cause}
          </Badge>
          {incident.acknowledgedAt ? (
            <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
              <ShieldCheck className="mr-1 size-3" />
              Acknowledged
            </Badge>
          ) : null}
        </div>

        {incident.summary ? (
          <p className="mt-1.5 line-clamp-1 text-xs text-neutral-600">{incident.summary}</p>
        ) : null}

        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-neutral-500">
          <span className="inline-flex items-center gap-1.5">
            <Link2 className="size-3.5" />
            <span className="max-w-[420px] truncate">{incident.monitor.url}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="size-3.5" />
            {formatDateTime(incident.startedAt)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Globe className="size-3.5" />
            {formatDuration(incident.startedAt, incident.resolvedAt)}
          </span>
        </div>
      </Link>
    </div>
  );
};

export { IncidentListItem };

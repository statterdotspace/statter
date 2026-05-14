import Link from 'next/link';
import { AlertCircle, CheckCircle2, Clock, Globe, Link2 } from 'lucide-react';
import {
  incidentCauseClass,
  incidentStatusClass,
  type Incident,
  type IncidentStatus,
} from '@/entities/incident';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';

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
    <Link
      href={`/${workspaceSlug}/monitors/${incident.monitorId}/incidents/${incident.id}`}
      className="group block rounded-2xl border border-neutral-200 px-4 py-4 transition-colors hover:border-neutral-300 hover:bg-neutral-50/40"
    >
      <div className="flex flex-wrap items-center gap-2">
        {isOpen ? (
          <AlertCircle className="size-4 text-rose-500" />
        ) : (
          <CheckCircle2 className="size-4 text-emerald-500" />
        )}
        <p className="truncate text-lg leading-none font-semibold text-neutral-900 transition-colors group-hover:text-primary">
          {incident.monitor.name}
        </p>
        <Badge
          variant="outline"
          className={cn('capitalize border', incidentStatusClass[incident.status as IncidentStatus])}
        >
          {incident.status}
        </Badge>
        <Badge
          variant="outline"
          className={cn('capitalize border', incidentCauseClass[incident.cause])}
        >
          {incident.cause}
        </Badge>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-neutral-500">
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
  );
};

export { IncidentListItem };

import Link from 'next/link';
import { AlertTriangle, Clock, Globe, Hash, Link2, Timer } from 'lucide-react';
import { incidentStatusClass, type Incident, type IncidentStatus } from '@/entities/incident';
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

const IncidentListItem = ({ incident, workspaceSlug }: IncidentListItemProps) => {
  return (
    <Link
      href={`/${workspaceSlug}/monitors/${incident.monitorId}/incidents/${incident.id}`}
      className="group block rounded-2xl border border-neutral-200 px-4 py-4 transition-colors hover:border-neutral-300 hover:bg-neutral-50/40"
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="truncate text-lg leading-none font-semibold text-neutral-900 transition-colors group-hover:text-primary">
          {incident.monitor.name}
        </p>
        <Badge
          variant="outline"
          className={cn('capitalize border', incidentStatusClass[incident.status as IncidentStatus])}
        >
          {incident.status}
        </Badge>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-neutral-500">
        <span className="inline-flex items-center gap-1.5">
          <Link2 className="size-3.5" />
          <span className="max-w-[420px] truncate">{incident.monitor.url}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Clock className="size-3.5" />
          {formatDateTime(incident.checkedAt)}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Globe className="size-3.5" />
          {incident.region.toUpperCase()}
        </span>
        {incident.statusCode !== null && (
          <span className="inline-flex items-center gap-1.5">
            <Hash className="size-3.5" />
            {incident.statusCode}
          </span>
        )}
        {incident.latencyMs !== null && (
          <span className="inline-flex items-center gap-1.5">
            <Timer className="size-3.5" />
            {incident.latencyMs} ms
          </span>
        )}
      </div>

      {incident.errorMessage ? (
        <p className="mt-2 inline-flex items-center gap-1.5 truncate text-sm text-rose-600">
          <AlertTriangle className="size-3.5 shrink-0" />
          <span className="truncate">{incident.errorMessage}</span>
        </p>
      ) : null}
    </Link>
  );
};

export { IncidentListItem };

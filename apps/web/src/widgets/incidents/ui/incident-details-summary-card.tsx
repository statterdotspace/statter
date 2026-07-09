import Link from 'next/link';
import { AlertCircle, CheckCircle2, Clock, Link2 } from 'lucide-react';
import {
  incidentCauseClass,
  incidentStatusClass,
  type Incident,
  type IncidentStatus,
} from '@/entities/incident';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';

interface IncidentDetailsSummaryCardProps {
  incident: Incident;
  workspaceSlug: string;
}

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString('uk-UA', {
    dateStyle: 'long',
    timeStyle: 'medium',
  });

const formatDuration = (start: string, end: string | null) => {
  if (!end) return 'Ongoing';
  const ms = new Date(end).getTime() - new Date(start).getTime();
  const minutes = Math.floor(ms / 60000);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (hours < 24) return `${hours}h ${remainingMinutes}m`;
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h`;
};

const IncidentDetailsSummaryCard = ({ incident, workspaceSlug }: IncidentDetailsSummaryCardProps) => {
  const isOpen = incident.status === 'open';

  return (
    <Card className="rounded-2xl border border-neutral-200 bg-white ring-0">
      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {isOpen ? (
            <AlertCircle className="size-5 text-rose-500" />
          ) : (
            <CheckCircle2 className="size-5 text-emerald-500" />
          )}
          <CardTitle className="truncate text-xl font-semibold text-neutral-900">
            <Link
              href={`/${workspaceSlug}/monitors/${incident.monitorId}`}
              className="transition-colors hover:text-primary"
            >
              {incident.monitor.name}
            </Link>
          </CardTitle>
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
        <CardDescription className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-neutral-500">
          <span className="inline-flex items-center gap-1.5">
            <Link2 className="size-3.5" />
            {incident.monitor.url}
          </span>
        </CardDescription>
      </CardHeader>

      <CardContent className="grid grid-cols-2 gap-4 border-t border-neutral-100 pt-4 sm:grid-cols-3">
        <div>
          <p className="text-xs font-medium text-neutral-500 uppercase tracking-wide">Started at</p>
          <p className="mt-1 text-sm font-semibold text-neutral-900">
            {formatDateTime(incident.startedAt)}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-neutral-500 uppercase tracking-wide">Resolved at</p>
          <p className="mt-1 text-sm font-semibold text-neutral-900">
            {incident.resolvedAt ? formatDateTime(incident.resolvedAt) : '—'}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-neutral-500 uppercase tracking-wide">Duration</p>
          <p className="mt-1 text-sm font-semibold text-neutral-900">
            {formatDuration(incident.startedAt, incident.resolvedAt)}
          </p>
        </div>
      </CardContent>
    </Card>
  );
};

export { IncidentDetailsSummaryCard };

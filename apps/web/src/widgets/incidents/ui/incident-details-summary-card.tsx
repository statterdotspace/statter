import Link from 'next/link';
import { AlertTriangle, Clock, Globe, Link2 } from 'lucide-react';
import { incidentStatusClass, type Incident, type IncidentStatus } from '@/entities/incident';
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

const IncidentDetailsSummaryCard = ({ incident, workspaceSlug }: IncidentDetailsSummaryCardProps) => {
  return (
    <Card className="rounded-2xl border border-neutral-200 bg-white ring-0">
      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-center gap-2">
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
        </div>
        <CardDescription className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-neutral-500">
          <span className="inline-flex items-center gap-1.5">
            <Link2 className="size-3.5" />
            {incident.monitor.url}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="size-3.5" />
            {formatDateTime(incident.checkedAt)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Globe className="size-3.5" />
            {incident.region.toUpperCase()}
          </span>
        </CardDescription>
      </CardHeader>

      <CardContent className="grid grid-cols-2 gap-4 border-t border-neutral-100 pt-4 sm:grid-cols-3">
        <div>
          <p className="text-xs font-medium text-neutral-500 uppercase tracking-wide">Status code</p>
          <p className="mt-1 text-lg font-semibold text-neutral-900 tabular-nums">
            {incident.statusCode ?? '—'}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-neutral-500 uppercase tracking-wide">Latency</p>
          <p className="mt-1 text-lg font-semibold text-neutral-900 tabular-nums">
            {incident.latencyMs !== null ? `${incident.latencyMs} ms` : '—'}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-neutral-500 uppercase tracking-wide">
            Response size
          </p>
          <p className="mt-1 text-lg font-semibold text-neutral-900 tabular-nums">
            {incident.responseSizeBytes !== null ? `${incident.responseSizeBytes} B` : '—'}
          </p>
        </div>
      </CardContent>

      {incident.errorMessage ? (
        <CardContent className="border-t border-neutral-100 pt-4">
          <p className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 uppercase tracking-wide">
            <AlertTriangle className="size-3.5" />
            Error message
          </p>
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {incident.errorMessage}
          </p>
        </CardContent>
      ) : null}
    </Card>
  );
};

export { IncidentDetailsSummaryCard };

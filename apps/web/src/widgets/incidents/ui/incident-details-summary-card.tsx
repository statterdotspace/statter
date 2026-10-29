import Link from 'next/link';
import { AlertCircle, CheckCircle2, Clock3, Link2 } from 'lucide-react';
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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@statter/ui/components/card';

interface IncidentDetailsSummaryCardProps {
  incident: Incident;
  workspaceSlug: string;
}

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString('uk-UA', {
    dateStyle: 'medium',
    timeStyle: 'medium',
  });

const formatDuration = (start: string, end: string | null) => {
  if (!end) return 'Ongoing';
  const seconds = Math.max(
    0,
    Math.floor((new Date(end).getTime() - new Date(start).getTime()) / 1000)
  );
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ${minutes % 60}m`;
  return `${Math.floor(hours / 24)}d ${hours % 24}h ${minutes % 60}m`;
};

const IncidentDetailsSummaryCard = ({
  incident,
  workspaceSlug,
}: IncidentDetailsSummaryCardProps) => {
  const isOpen = incident.status === 'open';

  return (
    <Card className="rounded-2xl border border-border bg-card shadow-sm ring-0">
      <CardHeader className="gap-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          {isOpen ? (
            <AlertCircle className="size-5 text-rose-500" />
          ) : (
            <CheckCircle2 className="size-5 text-emerald-500" />
          )}
          <CardTitle className="break-words text-lg font-semibold text-foreground">
            <Link
              href={`/${workspaceSlug}/monitors/${incident.monitorId}`}
              className="transition-colors hover:text-primary"
            >
              {incident.monitor.name}
            </Link>
          </CardTitle>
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
        </div>
        <CardDescription className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <Link2 className="size-3.5" />
            <span className="break-all">{incident.monitor.url}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock3 className="size-3.5" />
            Started {formatDateTime(incident.startedAt)}
          </span>
        </CardDescription>
        {incident.summary ? (
          <div className="rounded-xl border border-border bg-muted/50 px-4 py-3.5">
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Detected issue
            </p>
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
              {incident.summary}
            </p>
          </div>
        ) : null}
      </CardHeader>

      <CardContent className="border-t border-border p-5 sm:p-6">
        <dl className="grid grid-cols-2 gap-5 lg:grid-cols-4">
          {[
            { label: 'Duration', value: formatDuration(incident.startedAt, incident.resolvedAt) },
            { label: 'Started', value: formatDateTime(incident.startedAt) },
            {
              label: 'Resolved',
              value: incident.resolvedAt
                ? formatDateTime(incident.resolvedAt)
                : 'Awaiting recovery',
            },
            {
              label: 'Time to acknowledge',
              value: incident.acknowledgedAt
                ? formatDuration(incident.startedAt, incident.acknowledgedAt)
                : isOpen
                  ? 'Not acknowledged yet'
                  : 'Not acknowledged',
            },
          ].map(({ label, value }) => (
            <div key={label}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="mt-1 text-sm font-medium tabular-nums text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
};

export { IncidentDetailsSummaryCard };

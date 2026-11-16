import Link from 'next/link';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Gauge,
  Link2,
  Timer,
  UserRound,
} from 'lucide-react';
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
import { Card, CardContent, CardHeader } from '@statter/ui/components/card';
import { Separator } from '@statter/ui/components/separator';

interface IncidentDetailsSummaryCardProps {
  incident: Incident;
  workspaceSlug: string;
  assigneeEmail?: string | null;
}

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString('uk-UA', {
    dateStyle: 'medium',
    timeStyle: 'medium',
  });

const formatDuration = (start: string, end: string | null) => {
  const seconds = Math.max(
    0,
    Math.floor(((end ? new Date(end).getTime() : Date.now()) - new Date(start).getTime()) / 1000)
  );
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ${minutes % 60}m`;
  return `${Math.floor(hours / 24)}d ${hours % 24}h ${minutes % 60}m`;
};

/**
 * The incident header: what broke, how loud it is, and the four numbers a
 * responder scans first — status, severity, elapsed time and who owns it.
 */
const IncidentDetailsSummaryCard = ({
  incident,
  workspaceSlug,
  assigneeEmail,
}: IncidentDetailsSummaryCardProps) => {
  const isOpen = incident.status === 'open';

  const stats = [
    {
      label: 'Status',
      value: isOpen ? 'Open' : 'Resolved',
      icon: Activity,
    },
    {
      label: 'Severity',
      value: incidentSeverityLabel[incident.severity],
      icon: Gauge,
    },
    {
      label: 'Duration',
      value: incident.resolvedAt
        ? formatDuration(incident.startedAt, incident.resolvedAt)
        : 'Ongoing',
      icon: Timer,
    },
    {
      label: 'Assigned to',
      value: assigneeEmail ?? (incident.assigneeId ? 'Former member' : 'Unassigned'),
      icon: UserRound,
    },
  ];

  return (
    <Card className="gap-0 py-0">
      <CardHeader className="gap-4 px-5 pt-5">
        <div className="flex items-start gap-3">
          <span
            className={cn(
              'flex size-12 shrink-0 items-center justify-center rounded-full',
              isOpen
                ? 'bg-destructive/10 text-destructive border border-destructive/10'
                : 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/10'
            )}
          >
            {isOpen ? <AlertCircle className="size-6" /> : <CheckCircle2 className="size-6" />}
          </span>
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/${workspaceSlug}/monitors/${incident.monitorId}`}
                className="break-words text-xl font-semibold text-foreground transition-colors hover:text-primary"
              >
                {incident.monitor.name}
              </Link>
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
              <Badge
                variant="outline"
                className={cn('border', incidentTriggerClass[incident.trigger])}
              >
                {incidentTriggerLabel[incident.trigger]}
              </Badge>
              <Badge
                variant="outline"
                className={cn('capitalize border', incidentCauseClass[incident.cause])}
              >
                {incident.cause}
              </Badge>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
              <a
                href={incident.monitor.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-w-0 items-center gap-1.5 transition-colors hover:text-foreground"
              >
                <Link2 className="size-3.5 shrink-0" />
                <span className="break-all">{incident.monitor.url}</span>
                <ExternalLink className="size-3 shrink-0" />
              </a>
              <span className="inline-flex items-center gap-1.5">
                <Clock3 className="size-3.5 shrink-0" />
                Started {formatDateTime(incident.startedAt)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Timer className="size-3.5 shrink-0" />
                {incident.resolvedAt
                  ? `Resolved in ${formatDuration(incident.startedAt, incident.resolvedAt)}`
                  : `Ongoing for ${formatDuration(incident.startedAt, null)}`}
              </span>
            </div>
          </div>
        </div>

        {incident.summary ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3.5 dark:border-rose-900/40 dark:bg-rose-950/30">
            <p className="mb-1 text-sm font-semibold text-rose-700 dark:text-rose-400">
              Detected issue
            </p>
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
              {incident.summary}
            </p>
          </div>
        ) : null}
      </CardHeader>

      <Separator className="mt-5" />

      <CardContent className="px-5 py-4">
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map(({ label, value, icon: Icon }) => (
            <div
              key={label}
              className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 px-3.5 py-3"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-background text-muted-foreground shadow-sm">
                <Icon className="size-4.5" />
              </span>
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="mt-0.5 truncate text-sm font-medium text-foreground" title={value}>
                  {value}
                </dd>
              </div>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
};

export { IncidentDetailsSummaryCard };

'use client';

import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  Link2,
  ShieldCheck,
} from 'lucide-react';
import { PublishToStatusPageButton } from '@/features/incident';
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
import { useDateFormatter } from '@/shared/lib/date';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@statter/ui/components/badge';

interface IncidentListItemProps {
  incident: Incident;
  workspaceSlug: string;
}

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
  const formatter = useDateFormatter();
  const isOpen = incident.status === 'open';

  return (
    <div className="rounded-2xl border border-border bg-muted/30 p-1.5">
      <Link
        href={`/${workspaceSlug}/monitors/${incident.monitorId}/incidents/${incident.id}`}
        className="group block rounded-xl border border-border/70 bg-card px-4 py-4 shadow-sm transition-shadow hover:shadow-md"
      >
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {isOpen ? (
                <AlertCircle className="size-4 shrink-0 text-rose-500" />
              ) : (
                <CheckCircle2 className="size-4 shrink-0 text-emerald-500" />
              )}
              <p className="truncate text-base font-semibold text-foreground transition-colors group-hover:text-primary">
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
            </div>
            <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
              {incident.summary || 'The monitor reported an unexpected result.'}
            </p>
          </div>
          <ExternalLink className="hidden size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground md:block" />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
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
            <Badge variant="outline" className="border-border bg-muted/60 text-muted-foreground">
              <ShieldCheck className="mr-1 size-3" />
              Acknowledged
            </Badge>
          ) : null}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border/70 pt-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Link2 className="size-3.5" />
            <span className="max-w-[420px] truncate">{incident.monitor.url}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="size-3.5" />
            {formatter.dateTime(incident.startedAt)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Globe className="size-3.5" />
            {formatDuration(incident.startedAt, incident.resolvedAt)}
          </span>
        </div>
      </Link>

      <div className="flex items-center justify-end px-2 py-1.5">
        <PublishToStatusPageButton
          incidentId={incident.id}
          monitorId={incident.monitorId}
          workspaceSlug={workspaceSlug}
          variant="ghost"
          size="sm"
          label="Publish to status page"
        />
      </div>
    </div>
  );
};

export { IncidentListItem };

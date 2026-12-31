'use client';

import Link from 'next/link';
import { TriangleAlert } from 'lucide-react';
import type { Incident } from '@/entities';
import { getIncidentPhase, incidentPhaseMeta } from '@/entities/incident';
import { useDateFormatter } from '@/shared/lib/date';
import { DetailsSection } from '@/shared/ui/details-layout';
import { StatusDot } from '@/shared/ui/list-meta';
import { SectionEmpty } from '@/shared/ui/section-empty';
import { Skeleton } from '@statter/ui/components/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@statter/ui/components/table';

interface MonitorIncidentsCardProps {
  incidents: Incident[];
  isLoading: boolean;
  workspaceSlug: string;
}

const formatDuration = (startedAt: string, resolvedAt: string | null): string => {
  const end = resolvedAt ? new Date(resolvedAt).getTime() : Date.now();
  const seconds = Math.max(0, (end - new Date(startedAt).getTime()) / 1000);
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
};

const MonitorIncidentsCard = ({
  incidents,
  isLoading,
  workspaceSlug,
}: MonitorIncidentsCardProps) => {
  const formatter = useDateFormatter();

  return (
    <DetailsSection title="Incidents" description="Confirmed downtime periods for this monitor">
      {!isLoading && incidents.length === 0 ? (
        <SectionEmpty
          icon={TriangleAlert}
          title="No incidents yet"
          description="Incidents will appear here when this monitor detects an issue."
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <Table className="text-sm">
            <TableHeader>
              <TableRow className="hover:bg-transparent [&>th]:h-8 [&>th]:text-xs [&>th]:font-medium [&>th]:text-muted-foreground">
                <TableHead>Started</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Cause</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Resolved</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading
                ? Array.from({ length: 3 }).map((_, i) => (
                    <TableRow key={i} className="h-9">
                      {Array.from({ length: 5 }).map((__, j) => (
                        <TableCell key={j} className="py-1.5">
                          <Skeleton className="h-3.5 w-16" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                : incidents.map((incident) => (
                    <TableRow key={incident.id} className="h-9 hover:bg-muted/40 [&>td]:py-1.5">
                      <TableCell>
                        <Link
                          href={`/${workspaceSlug}/monitors/${incident.monitorId}/incidents/${incident.id}`}
                          className="whitespace-nowrap text-foreground transition-colors hover:text-primary hover:underline"
                        >
                          {formatter.pattern(incident.startedAt, 'dayMonthTime')}
                        </Link>
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {formatDuration(incident.startedAt, incident.resolvedAt)}
                      </TableCell>
                      <TableCell className="max-w-[200px] truncate capitalize text-muted-foreground">
                        {incident.cause}
                      </TableCell>
                      <TableCell>
                        <StatusDot
                          meta={incidentPhaseMeta[getIncidentPhase(incident)]}
                          pulse={getIncidentPhase(incident) === 'unacknowledged'}
                        />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {formatter.pattern(incident.resolvedAt, 'dayMonthTime')}
                      </TableCell>
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        </div>
      )}
    </DetailsSection>
  );
};

export { MonitorIncidentsCard };

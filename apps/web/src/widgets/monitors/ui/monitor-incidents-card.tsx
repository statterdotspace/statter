import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@statter/ui/components/empty';
import { Activity, TriangleAlert } from 'lucide-react';
import type { Incident } from '@/entities';
import { Badge } from '@statter/ui/components/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@statter/ui/components/card';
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
}

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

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

const MonitorIncidentsCard = ({ incidents, isLoading }: MonitorIncidentsCardProps) => {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="inline-flex items-center gap-2">
          <Activity className="size-4" />
          Incidents
        </CardTitle>
        <CardDescription>Confirmed downtime periods for this monitor</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Started</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Cause</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Resolved</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 5 }).map((__, j) => (
                      <TableCell key={j}>
                        <Skeleton className="h-4 w-20" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : incidents.length > 0 ? (
                incidents.map((incident) => (
                  <TableRow key={incident.id}>
                    <TableCell>{formatDateTime(incident.startedAt)}</TableCell>
                    <TableCell className="tabular-nums">
                      {formatDuration(incident.startedAt, incident.resolvedAt)}
                    </TableCell>
                    <TableCell className="capitalize">{incident.cause}</TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          incident.status === 'open'
                            ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                        }
                      >
                        {incident.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {incident.resolvedAt ? formatDateTime(incident.resolvedAt) : '—'}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-sm text-neutral-500">
                    <Empty>
                      <EmptyHeader>
                        <EmptyMedia variant="icon">
                          <TriangleAlert className="size-5" />
                        </EmptyMedia>
                        <EmptyTitle>No incidents yet</EmptyTitle>
                        <EmptyDescription>
                          Incidents will appear here when this monitor detects an issue.
                        </EmptyDescription>
                      </EmptyHeader>
                    </Empty>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
};

export { MonitorIncidentsCard };

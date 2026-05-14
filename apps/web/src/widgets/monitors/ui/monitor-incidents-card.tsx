import { Activity } from 'lucide-react';
import type { Incident } from '@/entities';
import { Badge } from '@/shared/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { Skeleton } from '@/shared/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table';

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
    <Card className="border border-neutral-200 ring-0">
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
                            ? 'border-rose-200 bg-rose-50 text-rose-700'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700'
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
                    No incidents recorded.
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

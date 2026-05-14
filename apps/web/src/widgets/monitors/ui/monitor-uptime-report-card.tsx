import type { MonitorPeriodStat } from '@/entities';
import { Card } from '@/shared/ui/card';
import { Skeleton } from '@/shared/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';

interface MonitorUptimeReportCardProps {
  rows: MonitorPeriodStat[];
  isLoading: boolean;
}

const formatDuration = (seconds: number): string => {
  if (!seconds || seconds <= 0) return '0s';
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
};

const formatUptime = (pct: number): string => {
  // Show two decimals, but keep 100% clean like the reference UI.
  return pct >= 100 ? '100%' : `${pct.toFixed(2)}%`;
};

const MonitorUptimeReportCard = ({ rows, isLoading }: MonitorUptimeReportCardProps) => {
  return (
    <Card className="overflow-hidden border border-neutral-200 bg-white ring-0">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="uppercase text-xs tracking-wide">Time period</TableHead>
              <TableHead className="uppercase text-xs tracking-wide">Uptime</TableHead>
              <TableHead className="uppercase text-xs tracking-wide">Downtime</TableHead>
              <TableHead className="uppercase text-xs tracking-wide">Incidents</TableHead>
              <TableHead className="uppercase text-xs tracking-wide">Longest incident</TableHead>
              <TableHead className="uppercase text-xs tracking-wide">Avg. incident</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading
              ? Array.from({ length: 7 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 6 }).map((__, j) => (
                      <TableCell key={j}>
                        <Skeleton className="h-4 w-16" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              : rows.map((row) => (
                  <TableRow key={row.period}>
                    <TableCell className="text-neutral-500">{row.period}</TableCell>
                    <TableCell
                      className={
                        row.uptimePct >= 100 ? 'tabular-nums' : 'tabular-nums text-amber-600'
                      }
                    >
                      {formatUptime(row.uptimePct)}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {formatDuration(row.downtimeSeconds)}
                    </TableCell>
                    <TableCell
                      className={row.incidents > 0 ? 'tabular-nums text-rose-600' : 'tabular-nums'}
                    >
                      {row.incidents}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {formatDuration(row.longestSeconds)}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {formatDuration(row.avgSeconds)}
                    </TableCell>
                  </TableRow>
                ))}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
};

export { MonitorUptimeReportCard };

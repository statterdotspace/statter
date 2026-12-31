import type { MonitorPeriodStat } from '@/entities';
import { cn } from '@/shared/lib/utils';
import { DetailsSection } from '@/shared/ui/details-layout';
import { Skeleton } from '@statter/ui/components/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@statter/ui/components/table';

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
    <DetailsSection title="Uptime report">
      <div className="overflow-x-auto rounded-lg border border-border">
        <Table className="text-sm">
          <TableHeader>
            <TableRow className="hover:bg-transparent [&>th]:h-8 [&>th]:text-xs [&>th]:font-medium [&>th]:text-muted-foreground">
              <TableHead>Time period</TableHead>
              <TableHead>Uptime</TableHead>
              <TableHead>Downtime</TableHead>
              <TableHead>Incidents</TableHead>
              <TableHead>Longest incident</TableHead>
              <TableHead>Avg. incident</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading
              ? Array.from({ length: 7 }).map((_, i) => (
                  <TableRow key={i} className="h-9">
                    {Array.from({ length: 6 }).map((__, j) => (
                      <TableCell key={j} className="py-1.5">
                        <Skeleton className="h-3.5 w-14" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              : rows.map((row) => (
                  <TableRow key={row.period} className="h-9 hover:bg-muted/40 [&>td]:py-1.5">
                    <TableCell className="text-muted-foreground">{row.period}</TableCell>
                    <TableCell
                      className={cn(
                        'tabular-nums',
                        row.uptimePct < 100 && 'text-amber-600 dark:text-amber-400'
                      )}
                    >
                      {formatUptime(row.uptimePct)}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {formatDuration(row.downtimeSeconds)}
                    </TableCell>
                    <TableCell
                      className={cn(
                        'tabular-nums',
                        row.incidents > 0 && 'text-rose-600 dark:text-rose-400'
                      )}
                    >
                      {row.incidents}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {formatDuration(row.longestSeconds)}
                    </TableCell>
                    <TableCell className="tabular-nums">{formatDuration(row.avgSeconds)}</TableCell>
                  </TableRow>
                ))}
          </TableBody>
        </Table>
      </div>
    </DetailsSection>
  );
};

export { MonitorUptimeReportCard };

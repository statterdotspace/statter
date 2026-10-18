import { Globe, Link2, Timer } from 'lucide-react';
import type { Monitor } from '@/entities';
import {
  monitorEnvironmentClass,
  monitorEnvironmentLabel,
  monitorStatusClass,
} from '@/entities/monitor';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@statter/ui/components/badge';
import { Card, CardDescription, CardHeader, CardTitle } from '@statter/ui/components/card';

interface MonitorDetailsSummaryCardProps {
  monitor: Monitor;
}

const MonitorDetailsSummaryCard = ({ monitor }: MonitorDetailsSummaryCardProps) => {
  return (
    <Card>
      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle className="truncate text-xl font-semibold text-neutral-900">
            {monitor.name}
          </CardTitle>
          <Badge
            variant="outline"
            className={cn('capitalize border px-2 py-0.5', monitorStatusClass[monitor.status])}
          >
            {monitor.status}
          </Badge>
          <Badge
            variant="outline"
            className={cn(
              'capitalize',
              monitor.lastCheck?.status === 'up'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
            )}
          >
            last check: {monitor.lastCheck?.status ?? 'none'}
          </Badge>
          <Badge
            variant="outline"
            className={cn('border', monitorEnvironmentClass[monitor.environment])}
          >
            {monitorEnvironmentLabel[monitor.environment]}
          </Badge>
          {/* Tags are what routing rules match on, so they belong up front. */}
          {(monitor.tags ?? []).map((tag) => (
            <Badge key={tag} variant="outline" className="border-neutral-200 text-neutral-600">
              #{tag}
            </Badge>
          ))}
          {monitor.latencyBudget?.enabled ? (
            <Badge
              variant="outline"
              className="border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-700 dark:bg-violet-950/50 dark:text-violet-300"
              title={`An incident opens after ${monitor.latencyBudget.forConsecutiveChecks} checks above the ceiling`}
            >
              p{monitor.latencyBudget.percentile} &lt; {monitor.latencyBudget.thresholdMs}ms
            </Badge>
          ) : null}
        </div>
        <CardDescription className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-neutral-500">
          <span className="inline-flex items-center gap-1.5">
            <Link2 className="size-3.5" />
            {monitor.url}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Globe className="size-3.5" />
            {monitor.region.toUpperCase()} · {monitor.type.toUpperCase()}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Timer className="size-3.5" />
            every {monitor.intervalSeconds}s
          </span>
        </CardDescription>
      </CardHeader>
    </Card>
  );
};

export { MonitorDetailsSummaryCard };

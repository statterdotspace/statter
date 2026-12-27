import { Globe, Link2, Timer } from 'lucide-react';
import type { Monitor } from '@/entities';
import {
  monitorEnvironmentClass,
  monitorEnvironmentLabel,
  monitorRegionLabel,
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
        <CardTitle className="truncate text-xl font-semibold text-neutral-900">
          {monitor.name}
        </CardTitle>
        {/* Badges sit on their own line so a long name never squeezes them. */}
        <div className="flex flex-wrap items-center gap-2">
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
            {(monitor.regions ?? []).map(monitorRegionLabel).join(', ')} ·{' '}
            {monitor.type.toUpperCase()}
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

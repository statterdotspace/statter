import { cn } from '@/shared/lib/utils';
import { Skeleton } from '@statter/ui/components/skeleton';

/**
 * The thin KPI line shared by the monitor page and analytics: cells divided by
 * hairlines inside one bordered strip instead of separate stat cards. The
 * caller picks the column count (`sm:grid-cols-3`, `lg:grid-cols-4`, …).
 */
const MetricStrip = ({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) => (
  <div
    className={cn(
      'grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border',
      className
    )}
  >
    {children}
  </div>
);

export type MetricAccent = 'default' | 'emerald' | 'rose' | 'amber';

interface MetricCellProps {
  label: string;
  isLoading?: boolean;
  value: React.ReactNode;
  unit?: string;
  sub?: string;
  accent?: MetricAccent;
}

const accentText: Record<MetricAccent, string> = {
  default: 'text-foreground',
  emerald: 'text-emerald-600 dark:text-emerald-400',
  rose: 'text-rose-600 dark:text-rose-400',
  amber: 'text-amber-600 dark:text-amber-400',
};

/** One cell of the metric strip: a muted label, the number, a muted hint. */
const MetricCell = ({
  label,
  isLoading = false,
  value,
  unit,
  sub,
  accent = 'default',
}: MetricCellProps) => (
  <div className="min-w-0 space-y-1 bg-background px-3 py-2.5">
    <p className="truncate text-xs text-muted-foreground" title={label}>
      {label}
    </p>
    {isLoading ? (
      <Skeleton className="h-5 w-16" />
    ) : (
      <p className="flex items-baseline gap-1 truncate">
        <span className={cn('text-base font-semibold tabular-nums', accentText[accent])}>
          {value}
        </span>
        {unit ? <span className="truncate text-xs text-muted-foreground">{unit}</span> : null}
      </p>
    )}
    <p className="min-h-4 truncate text-xs text-muted-foreground/80" title={sub}>
      {isLoading ? '' : (sub ?? '')}
    </p>
  </div>
);

export { MetricCell, MetricStrip };

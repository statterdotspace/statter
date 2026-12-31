'use client';

import { Check } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import { Skeleton } from '@statter/ui/components/skeleton';
import { cn } from '@/shared/lib/utils';
import { StatusDot, type StatusDotMeta } from '@/shared/ui/list-meta';
import { MetricCell, MetricStrip } from '@/shared/ui/metric-strip';
import { useBillingSummary } from '../model/use-billing-summary';

const cancelsMeta: StatusDotMeta = {
  label: 'Cancels at period end',
  dotClass: 'bg-destructive',
  textClass: 'text-destructive',
};

/** A metric-strip cell with a hairline meter in place of the hint line. */
const UsageCell = ({
  label,
  used,
  limit,
  barWidth,
  isNearLimit,
  isLoading,
}: {
  label: string;
  used: number;
  limit: number | null;
  barWidth: number;
  isNearLimit: boolean;
  isLoading: boolean;
}) => (
  <div className="min-w-0 space-y-1 bg-background px-3 py-2.5">
    <p className="truncate text-xs text-muted-foreground">{label}</p>
    {isLoading ? (
      <Skeleton className="h-5 w-16" />
    ) : (
      <p className="flex items-baseline gap-1 truncate">
        <span
          className={cn(
            'text-base font-semibold tabular-nums',
            isNearLimit ? 'text-rose-600 dark:text-rose-400' : 'text-foreground'
          )}
        >
          {used}
        </span>
        <span className="text-xs text-muted-foreground tabular-nums">/ {limit ?? '∞'}</span>
      </p>
    )}
    <div className="flex h-4 items-center">
      <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={cn(
            'h-full rounded-full transition-all',
            isNearLimit ? 'bg-destructive' : 'bg-primary'
          )}
          style={{ width: isLoading ? 0 : `${barWidth}%` }}
        />
      </div>
    </div>
  </div>
);

const BillingSummarySkeleton = () => (
  <div className="space-y-4" aria-busy="true">
    <div className="space-y-1.5">
      <Skeleton className="h-5 w-40" />
      <Skeleton className="h-3 w-64" />
    </div>
    <MetricStrip className="sm:grid-cols-3">
      <MetricCell label="Price" isLoading value={null} />
      <MetricCell label="Renews on" isLoading value={null} />
      <MetricCell label="Monitors used" isLoading value={null} />
    </MetricStrip>
    <div className="grid gap-2 sm:grid-cols-2">
      {Array.from({ length: 4 }).map((_, index) => (
        <Skeleton key={index} className="h-3.5 w-48" />
      ))}
    </div>
  </div>
);

const BillingSummaryCard = () => {
  const summary = useBillingSummary();
  const { subscription, tier, monitors } = summary;

  if (summary.isLoading) {
    return <BillingSummarySkeleton />;
  }

  if (!subscription || !tier || !summary.status) return null;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-base font-semibold text-foreground">{tier.name}</span>
            <StatusDot meta={summary.status} />
            {subscription.cancelAtPeriodEnd ? <StatusDot meta={cancelsMeta} /> : null}
          </div>
          <p className="text-xs text-muted-foreground">{tier.description}</p>
        </div>

        {summary.canManage || summary.canCancel ? (
          <div className="flex shrink-0 flex-wrap gap-2">
            {summary.canManage && (
              <Button
                variant="outline"
                onClick={summary.openPortal}
                disabled={summary.isOpeningPortal}
              >
                {summary.isOpeningPortal ? 'Opening…' : 'Manage billing'}
              </Button>
            )}
            {summary.canCancel && (
              <Button
                variant="ghost"
                className="text-muted-foreground"
                onClick={summary.cancelSubscription}
                disabled={summary.isCanceling}
              >
                {summary.isCanceling ? 'Canceling…' : 'Cancel subscription'}
              </Button>
            )}
          </div>
        ) : null}
      </div>

      <MetricStrip className={summary.periodEnd ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}>
        <MetricCell
          label="Price"
          value={`$${tier.priceMonthly}`}
          unit="/ mo"
          sub={`${tier.name} plan`}
        />
        {summary.periodEnd ? (
          <MetricCell
            label={subscription.cancelAtPeriodEnd ? 'Access ends on' : 'Renews on'}
            value={summary.periodEnd}
            accent={subscription.cancelAtPeriodEnd ? 'rose' : 'default'}
          />
        ) : null}
        <UsageCell
          label="Monitors used"
          used={monitors.used}
          limit={monitors.limit}
          barWidth={monitors.barWidth}
          isNearLimit={monitors.isNearLimit}
          isLoading={monitors.isLoading}
        />
      </MetricStrip>

      {summary.features.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">What&apos;s included</p>
          <ul className="grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
            {summary.features.map((feature) => (
              <li key={feature} className="flex items-start gap-2">
                <Check className="mt-0.5 size-3.5 shrink-0 text-primary" strokeWidth={2.5} />
                <span className="leading-snug text-foreground/90">{feature}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export { BillingSummaryCard };

'use client';

import { Check } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { getPlanFeatureList, getPlanTier, useSubscription } from '@/entities/billing';
import type { SubscriptionStatus } from '@/entities/billing';
import { useBillingPortal } from '@/features/billing';
import { monitorApi } from '@/shared/api';
import { Badge, type badgeVariants } from '@statter/ui/components/badge';
import { Button } from '@statter/ui/components/button';
import { Skeleton } from '@statter/ui/components/skeleton';
import { cn } from '@/shared/lib/utils';
import type { VariantProps } from 'class-variance-authority';
import { Card } from '@statter/ui/components';

const STATUS_VARIANT: Record<SubscriptionStatus, VariantProps<typeof badgeVariants>['variant']> = {
  active: 'default',
  trialing: 'secondary',
  past_due: 'destructive',
  paused: 'outline',
  canceled: 'outline',
};

const STATUS_LABEL: Record<SubscriptionStatus, string> = {
  active: 'Active',
  trialing: 'Trialing',
  past_due: 'Past due',
  paused: 'Paused',
  canceled: 'Canceled',
};

const useMonitorsCount = () =>
  useQuery({
    queryKey: ['monitors-count'],
    queryFn: () => monitorApi.list({ page: 1, perPage: 1 }),
    select: (response) => response.meta.total,
  });

const MonitorsUsage = ({ used, limit }: { used: number; limit: number | null }) => {
  const isUnlimited = limit === null;
  const percent = isUnlimited || limit === 0 ? 0 : Math.min(100, Math.round((used / limit) * 100));
  const isNearLimit = !isUnlimited && percent >= 80;

  return (
    <div className="flex flex-col gap-2 bg-card px-5 py-4 sm:col-span-2">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">Monitors used</span>
        <span className="font-medium">
          {used} <span className="text-muted-foreground">/ {isUnlimited ? '∞' : limit}</span>
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={cn(
            'h-full rounded-full transition-all',
            isNearLimit ? 'bg-destructive' : 'bg-primary'
          )}
          style={{ width: isUnlimited ? '8%' : `${Math.max(percent, used > 0 ? 4 : 0)}%` }}
        />
      </div>
    </div>
  );
};

const BillingSummaryCard = () => {
  const subscriptionQuery = useSubscription();
  const monitorsCountQuery = useMonitorsCount();
  const { openPortal, isOpeningPortal, cancelSubscription, isCanceling } = useBillingPortal();

  if (subscriptionQuery.isLoading) {
    return <Skeleton className="h-56 rounded-xl" />;
  }

  const subscription = subscriptionQuery.data;
  if (!subscription) return null;

  const tier = getPlanTier(subscription.plan);
  const features = getPlanFeatureList(subscription.plan);

  const canManage = subscription.hasPaymentMethod;
  const canCancel = canManage && !subscription.cancelAtPeriodEnd && subscription.plan !== 'free';

  return (
    <Card>
      <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Current plan
          </span>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-heading text-2xl font-semibold">{tier.name}</span>
            <Badge variant={STATUS_VARIANT[subscription.status]}>
              {STATUS_LABEL[subscription.status]}
            </Badge>
            {subscription.cancelAtPeriodEnd && (
              <Badge variant="destructive">Cancels at period end</Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">{tier.description}</p>
          {subscription.currentPeriodEnd && (
            <p className="text-sm text-muted-foreground">
              {subscription.cancelAtPeriodEnd ? 'Access ends on ' : 'Renews on '}
              <span className="text-foreground/80">
                {new Date(subscription.currentPeriodEnd).toLocaleDateString(undefined, {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </span>
            </p>
          )}
        </div>

        {(canManage || canCancel) && (
          <div className="flex shrink-0 flex-wrap gap-2">
            {canManage && (
              <Button variant="outline" onClick={openPortal} disabled={isOpeningPortal}>
                {isOpeningPortal ? 'Opening…' : 'Manage billing'}
              </Button>
            )}
            {canCancel && (
              <Button
                variant="ghost"
                className="text-muted-foreground"
                onClick={cancelSubscription}
                disabled={isCanceling}
              >
                {isCanceling ? 'Canceling…' : 'Cancel subscription'}
              </Button>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-px border-t border-border bg-border sm:grid-cols-2">
        <MonitorsUsage used={monitorsCountQuery.data ?? 0} limit={tier.limits.monitors} />
      </div>

      {features.length > 0 && (
        <div className="border-t border-border p-5">
          <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            What&apos;s included
          </span>
          <ul className="mt-3 grid gap-2.5 text-sm sm:grid-cols-2">
            {features.map((feature) => (
              <li key={feature} className="flex items-start gap-2.5">
                <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Check className="size-2.5" strokeWidth={3} />
                </span>
                <span className="leading-snug text-foreground/90">{feature}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
};

export { BillingSummaryCard };

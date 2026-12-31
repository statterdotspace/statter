'use client';

import { useQuery } from '@tanstack/react-query';
import { getPlanFeatureList, getPlanTier, useSubscription } from '@/entities/billing';
import type { SubscriptionStatus } from '@/entities/billing';
import { useBillingPortal } from '@/features/billing';
import { monitorApi } from '@/shared/api';
import { useDateFormatter } from '@/shared/lib/date';
import type { StatusDotMeta } from '@/shared/ui/list-meta';

const STATUS_META: Record<SubscriptionStatus, StatusDotMeta> = {
  active: {
    label: 'Active',
    dotClass: 'bg-emerald-500',
    textClass: 'text-emerald-700 dark:text-emerald-400',
  },
  trialing: {
    label: 'Trialing',
    dotClass: 'bg-sky-500',
    textClass: 'text-sky-700 dark:text-sky-400',
  },
  past_due: { label: 'Past due', dotClass: 'bg-destructive', textClass: 'text-destructive' },
  paused: {
    label: 'Paused',
    dotClass: 'bg-muted-foreground/50',
    textClass: 'text-muted-foreground',
  },
  canceled: {
    label: 'Canceled',
    dotClass: 'bg-muted-foreground/50',
    textClass: 'text-muted-foreground',
  },
};

const useMonitorsCount = () =>
  useQuery({
    queryKey: ['monitors-count'],
    queryFn: () => monitorApi.list({ page: 1, perPage: 1 }),
    select: (response) => response.meta.total,
  });

/** The current plan, its quota usage and the billing actions available on it. */
const useBillingSummary = () => {
  const formatter = useDateFormatter();
  const subscriptionQuery = useSubscription();
  const monitorsCountQuery = useMonitorsCount();
  const portal = useBillingPortal();

  const subscription = subscriptionQuery.data;
  const tier = subscription ? getPlanTier(subscription.plan) : null;
  const features = subscription ? getPlanFeatureList(subscription.plan) : [];

  const canManage = !!subscription?.hasPaymentMethod;
  const canCancel = canManage && !subscription?.cancelAtPeriodEnd && subscription?.plan !== 'free';

  const used = monitorsCountQuery.data ?? 0;
  const limit = tier?.limits.monitors ?? null;
  const isUnlimited = limit === null;
  const percent = isUnlimited || limit === 0 ? 0 : Math.min(100, Math.round((used / limit) * 100));

  return {
    isLoading: subscriptionQuery.isLoading,
    subscription,
    tier,
    features,
    status: subscription ? STATUS_META[subscription.status] : null,
    periodEnd: subscription?.currentPeriodEnd
      ? formatter.longDate(subscription.currentPeriodEnd)
      : null,
    canManage,
    canCancel,
    monitors: {
      isLoading: monitorsCountQuery.isLoading,
      used,
      limit,
      isUnlimited,
      percent,
      isNearLimit: !isUnlimited && percent >= 80,
      barWidth: isUnlimited ? 8 : Math.max(percent, used > 0 ? 4 : 0),
    },
    ...portal,
  };
};

export { useBillingSummary };

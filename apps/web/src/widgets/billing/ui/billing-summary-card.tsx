'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useSubscription } from '@/entities/billing';
import type { SubscriptionStatus } from '@/entities/billing';
import type { WorkspacePlan } from '@/entities/workspace';
import { useBillingPortal } from '@/features/billing';
import { Badge, type badgeVariants } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Skeleton } from '@/shared/ui/skeleton';
import type { VariantProps } from 'class-variance-authority';

const PLAN_DISPLAY_NAME: Record<WorkspacePlan, string> = {
  free: 'Free',
  pro: 'Pro',
  enterprise: 'Business',
};

const STATUS_VARIANT: Record<SubscriptionStatus, VariantProps<typeof badgeVariants>['variant']> = {
  active: 'default',
  trialing: 'secondary',
  past_due: 'destructive',
  paused: 'outline',
  canceled: 'outline',
};

const BillingSummaryCard = () => {
  const params = useParams<{ workspaceSlug: string }>();
  const subscriptionQuery = useSubscription();
  const { openPortal, isOpeningPortal, cancelSubscription, isCanceling } = useBillingPortal();

  if (subscriptionQuery.isLoading) {
    return (
      <Card>
        <CardContent className="p-4">
          <Skeleton className="h-24 rounded-lg" />
        </CardContent>
      </Card>
    );
  }

  const subscription = subscriptionQuery.data;
  if (!subscription) return null;

  const canManage = subscription.hasPaymentMethod;
  const canCancel = canManage && !subscription.cancelAtPeriodEnd && subscription.plan !== 'free';

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Current plan</CardTitle>
        <Badge variant={STATUS_VARIANT[subscription.status]}>{subscription.status}</Badge>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div>
          <p className="text-2xl font-semibold">{PLAN_DISPLAY_NAME[subscription.plan]}</p>
          {subscription.currentPeriodEnd && (
            <p className="text-sm text-muted-foreground">
              {subscription.cancelAtPeriodEnd ? 'Access ends on ' : 'Renews on '}
              {new Date(subscription.currentPeriodEnd).toLocaleDateString()}
            </p>
          )}
        </div>

        {subscription.cancelAtPeriodEnd && (
          <Badge variant="destructive" className="w-fit">
            Cancels at period end
          </Badge>
        )}

        <div className="flex flex-wrap gap-2">
          {canManage && (
            <Button variant="outline" onClick={openPortal} disabled={isOpeningPortal}>
              {isOpeningPortal ? 'Opening…' : 'Manage billing'}
            </Button>
          )}
          {canCancel && (
            <Button variant="outline" onClick={cancelSubscription} disabled={isCanceling}>
              {isCanceling ? 'Canceling…' : 'Cancel subscription'}
            </Button>
          )}
          <Button render={<Link href={`/${params.workspaceSlug}/plans`} />}>View plans</Button>
        </div>
      </CardContent>
    </Card>
  );
};

export { BillingSummaryCard };

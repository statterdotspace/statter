'use client';

import { usePlans, useSubscription } from '@/entities/billing';
import { useCheckout } from '@/features/billing';
import { Skeleton } from '@/shared/ui/skeleton';
import { PlanCard } from './plan-card';

const PlansGrid = () => {
  const plansQuery = usePlans();
  const subscriptionQuery = useSubscription();
  const { openCheckout, isOpening } = useCheckout();

  if (plansQuery.isLoading || subscriptionQuery.isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-96 rounded-xl" />
        ))}
      </div>
    );
  }

  const currentPlan = subscriptionQuery.data?.plan ?? 'free';

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {(plansQuery.data ?? []).map((plan) => (
        <PlanCard
          key={plan.plan}
          plan={plan}
          currentPlan={currentPlan}
          onSelect={openCheckout}
          isProcessing={isOpening}
        />
      ))}
    </div>
  );
};

export { PlansGrid };

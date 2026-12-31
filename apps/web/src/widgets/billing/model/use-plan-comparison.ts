'use client';

import { useState } from 'react';
import { useSubscription } from '@/entities/billing';
import { useCheckout } from '@/features/billing';

/** The plan table: the current plan, checkout and which feature groups are folded. */
const usePlanComparison = () => {
  const subscriptionQuery = useSubscription();
  const { openCheckout, isOpening } = useCheckout();
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const toggleGroup = (name: string) => setCollapsed((prev) => ({ ...prev, [name]: !prev[name] }));

  return {
    isLoading: subscriptionQuery.isLoading,
    currentPlan: subscriptionQuery.data?.plan ?? 'free',
    openCheckout,
    isOpening,
    collapsed,
    toggleGroup,
  };
};

export { usePlanComparison };

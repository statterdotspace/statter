'use client';

import { useQuery } from '@tanstack/react-query';
import { billingApi } from '@/shared/api';

const BILLING_SUBSCRIPTION_QUERY_KEY = ['billing-subscription'];

const useSubscription = () =>
  useQuery({
    queryKey: BILLING_SUBSCRIPTION_QUERY_KEY,
    queryFn: () => billingApi.getSubscription(),
  });

export { useSubscription, BILLING_SUBSCRIPTION_QUERY_KEY };

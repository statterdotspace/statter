'use client';

import { useQuery } from '@tanstack/react-query';
import { billingApi } from '@/shared/api';

const usePlans = () =>
  useQuery({
    queryKey: ['billing-plans'],
    queryFn: () => billingApi.getPlans(),
  });

const BILLING_SUBSCRIPTION_QUERY_KEY = ['billing-subscription'];

const useSubscription = () =>
  useQuery({
    queryKey: BILLING_SUBSCRIPTION_QUERY_KEY,
    queryFn: () => billingApi.getSubscription(),
  });

export { usePlans, useSubscription, BILLING_SUBSCRIPTION_QUERY_KEY };

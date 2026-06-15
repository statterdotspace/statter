'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { billingApi, getErrorMessage } from '@/shared/api';
import { BILLING_SUBSCRIPTION_QUERY_KEY } from '@/entities/billing';

const useBillingPortal = () => {
  const queryClient = useQueryClient();

  const openPortalMutation = useMutation({
    mutationFn: () => billingApi.createPortalSession(),
    onSuccess: ({ url }) => {
      window.location.href = url;
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const cancelSubscriptionMutation = useMutation({
    mutationFn: () => billingApi.cancelSubscription(),
    onSuccess: async () => {
      toast.success('Subscription will be canceled at the end of the billing period');
      await queryClient.invalidateQueries({ queryKey: BILLING_SUBSCRIPTION_QUERY_KEY });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return {
    openPortal: () => openPortalMutation.mutate(),
    isOpeningPortal: openPortalMutation.isPending,
    cancelSubscription: () => cancelSubscriptionMutation.mutate(),
    isCanceling: cancelSubscriptionMutation.isPending,
  };
};

export { useBillingPortal };

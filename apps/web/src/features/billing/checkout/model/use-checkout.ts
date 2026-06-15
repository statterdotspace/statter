'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { userApi, workspaceApi, getErrorMessage } from '@/shared/api';
import { getPaddleClient } from '@/shared/lib/paddle';
import { BILLING_SUBSCRIPTION_QUERY_KEY } from '@/entities/billing';
import type { BillingPlan } from '@/entities/billing';

const useCheckout = () => {
  const queryClient = useQueryClient();
  const [isOpening, setIsOpening] = useState(false);

  const workspaceQuery = useQuery({
    queryKey: ['workspace-current'],
    queryFn: () => workspaceApi.getCurrent(),
  });

  const userQuery = useQuery({
    queryKey: ['user-me'],
    queryFn: () => userApi.getMe(),
  });

  const openCheckout = async (plan: BillingPlan) => {
    if (!plan.paddlePriceId) return;

    const workspace = workspaceQuery.data;
    const user = userQuery.data;

    if (!workspace || !user) return;

    setIsOpening(true);

    try {
      const paddle = await getPaddleClient();

      if (!paddle) {
        toast.error('Failed to load the payment provider');
        return;
      }

      paddle.Checkout.open({
        items: [{ priceId: plan.paddlePriceId, quantity: 1 }],
        customer: { email: user.email },
        customData: { workspaceId: workspace.id },
        settings: { displayMode: 'overlay' },
      });

      paddle.Update({
        eventCallback: async (event) => {
          if (event.name === 'checkout.completed') {
            toast.success('Payment successful. Updating subscription...');
            setTimeout(() => {
              void queryClient.invalidateQueries({ queryKey: BILLING_SUBSCRIPTION_QUERY_KEY });
              void queryClient.invalidateQueries({ queryKey: ['workspace-current'] });
            }, 3000);
          }
        },
      });
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsOpening(false);
    }
  };

  return { openCheckout, isOpening };
};

export { useCheckout };

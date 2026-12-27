// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { integrationKeys } from '@/proprietary/entities/integration';
import { getErrorMessage } from '@/shared/api';
import { integrationApi } from '@/proprietary/shared/api/integration-api';

/** Sends a delivery Statter gave up on again; the runner picks it up within seconds. */
export const useRetryIntegrationDelivery = () => {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (deliveryId: string) => integrationApi.retryDelivery(deliveryId),
    onSuccess: async () => {
      toast.success('Delivery queued again');
      await queryClient.invalidateQueries({ queryKey: [...integrationKeys.all, 'deliveries'] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return {
    retry: (deliveryId: string) => mutation.mutate(deliveryId),
    retryingId: mutation.isPending ? mutation.variables : null,
  };
};

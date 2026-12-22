// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { integrationKeys } from '@/proprietary/entities/integration';
import type { IntegrationConnection } from '@/proprietary/entities/integration';
import { getErrorMessage } from '@/shared/api';
import { integrationApi } from '@/proprietary/shared/api/integration-api';

export const useCancelIntegrationSetup = () => {
  const queryClient = useQueryClient();

  const cancelMutation = useMutation({
    mutationFn: (connection: IntegrationConnection) => integrationApi.remove(connection.id),
    onSuccess: async () => {
      toast.success('Setup cancelled');
      await queryClient.invalidateQueries({ queryKey: integrationKeys.all });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return {
    cancelSetup: (connection: IntegrationConnection) => cancelMutation.mutate(connection),
    cancellingId: cancelMutation.isPending ? cancelMutation.variables?.id : null,
  };
};

'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { integrationKeys } from '@/entities/integration';
import type { IntegrationConnection, WebhookSecret } from '@/entities/integration';
import { getErrorMessage } from '@/shared/api';
import { integrationApi } from '@/shared/api/integration-api';

export const useManageIntegration = () => {
  const queryClient = useQueryClient();
  const [rotatedSecret, setRotatedSecret] = useState<WebhookSecret | null>(null);

  const testMutation = useMutation({
    mutationFn: (id: string) => integrationApi.test(id),
    onSuccess: async (result) => {
      if (result.ok) toast.success(`Connected as ${result.accountName ?? 'the connected account'}`);
      else toast.error(result.error ?? 'The tracker did not accept the connection');
      await queryClient.invalidateQueries({ queryKey: integrationKeys.all });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const rotateMutation = useMutation({
    mutationFn: (id: string) => integrationApi.rotateWebhookSecret(id),
    onSuccess: (secret) => setRotatedSecret(secret),
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return {
    test: (connection: IntegrationConnection) => testMutation.mutate(connection.id),
    testingId: testMutation.isPending ? testMutation.variables : null,
    rotateSecret: (connection: IntegrationConnection) => rotateMutation.mutate(connection.id),
    rotatedSecret,
    closeRotatedSecret: () => setRotatedSecret(null),
  };
};

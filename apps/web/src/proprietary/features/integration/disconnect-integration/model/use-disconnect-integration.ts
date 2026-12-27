// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { integrationKeys } from '@/proprietary/entities/integration';
import type { IntegrationConnection } from '@/proprietary/entities/integration';
import { getErrorMessage } from '@/shared/api';
import { integrationApi } from '@/proprietary/shared/api/integration-api';

export const useDisconnectIntegration = () => {
  const queryClient = useQueryClient();
  const [connection, setConnection] = useState<IntegrationConnection | null>(null);

  const mutation = useMutation({
    mutationFn: (id: string) => integrationApi.remove(id),
    onSuccess: async () => {
      toast.success('Issue tracker disconnected');
      await queryClient.invalidateQueries({ queryKey: integrationKeys.all });
      await queryClient.invalidateQueries({ queryKey: integrationKeys.routingRules() });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const handleConfirm = async () => {
    if (!connection) return;
    await mutation.mutateAsync(connection.id);
    setConnection(null);
  };

  return {
    connection,
    isOpen: Boolean(connection),
    openForDisconnect: (next: IntegrationConnection) => setConnection(next),
    handleOpenChange: (open: boolean) => {
      if (!open) setConnection(null);
    },
    handleConfirm,
    isSubmitting: mutation.isPending,
  };
};

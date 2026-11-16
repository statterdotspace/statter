'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiKeyKeys } from '@/entities/api-key';
import type { ApiKey } from '@/entities/api-key';
import { apiKeyApi, getErrorMessage } from '@/shared/api';

export const useRevokeApiKey = () => {
  const queryClient = useQueryClient();
  const [apiKey, setApiKey] = useState<ApiKey | null>(null);

  const mutation = useMutation({
    mutationFn: (id: string) => apiKeyApi.revoke(id),
    onSuccess: async () => {
      toast.success('API key revoked');
      await queryClient.invalidateQueries({ queryKey: apiKeyKeys.all });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const handleConfirm = async () => {
    if (!apiKey) return;
    try {
      await mutation.mutateAsync(apiKey.id);
      setApiKey(null);
    } catch {
      // toast handled
    }
  };

  return {
    apiKey,
    isOpen: Boolean(apiKey),
    openForRevoke: (next: ApiKey) => setApiKey(next),
    handleOpenChange: (open: boolean) => {
      if (!open) setApiKey(null);
    },
    handleConfirm,
    isSubmitting: mutation.isPending,
  };
};

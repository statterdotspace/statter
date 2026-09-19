'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { statusPageKeys } from '@/entities/status-page';
import { getErrorMessage, statusPageApi } from '@/shared/api';

export const useDeleteStatusPage = (onDeleted?: () => void) => {
  const queryClient = useQueryClient();
  const [pendingId, setPendingId] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (statusPageId: string) => statusPageApi.remove(statusPageId),
    onSuccess: async () => {
      toast.success('Status page deleted');
      await queryClient.invalidateQueries({ queryKey: statusPageKeys.lists() });
      onDeleted?.();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const confirm = async () => {
    if (!pendingId) return;

    try {
      await mutation.mutateAsync(pendingId);
      setPendingId(null);
    } catch {
      // Surfaced by the mutation's error toast.
    }
  };

  return {
    pendingId,
    requestDelete: setPendingId,
    cancel: () => setPendingId(null),
    confirm,
    isDeleting: mutation.isPending,
  };
};

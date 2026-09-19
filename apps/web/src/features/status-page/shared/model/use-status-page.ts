'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { statusPageKeys } from '@/entities/status-page';
import type { UpdateStatusPagePayload } from '@/entities/status-page';
import { getErrorMessage, statusPageApi } from '@/shared/api';

/**
 * Loads one status page and exposes a patch mutation the tab hooks build on.
 * Every tab writes through this single mutation, so the detail cache is
 * refreshed the same way no matter which form saved.
 */
export const useStatusPage = (statusPageId: string) => {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: statusPageKeys.detail(statusPageId),
    queryFn: () => statusPageApi.getById(statusPageId),
  });

  const mutation = useMutation({
    mutationFn: (payload: UpdateStatusPagePayload) =>
      statusPageApi.update(statusPageId, payload),
    onSuccess: async (statusPage) => {
      queryClient.setQueryData(statusPageKeys.detail(statusPageId), statusPage);
      await queryClient.invalidateQueries({ queryKey: statusPageKeys.lists() });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return {
    statusPage: query.data ?? null,
    isLoading: query.isLoading,
    isError: query.isError,
    update: mutation.mutateAsync,
    isSaving: mutation.isPending,
  };
};

/** Publish toggle, used from both the list and the editor header. */
export const useStatusPagePublish = (statusPageId: string) => {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (isPublished: boolean) => statusPageApi.update(statusPageId, { isPublished }),
    onSuccess: async (statusPage) => {
      toast.success(statusPage.isPublished ? 'Status page published' : 'Status page unpublished');
      queryClient.setQueryData(statusPageKeys.detail(statusPageId), statusPage);
      await queryClient.invalidateQueries({ queryKey: statusPageKeys.lists() });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return {
    setPublished: mutation.mutate,
    isPending: mutation.isPending,
  };
};

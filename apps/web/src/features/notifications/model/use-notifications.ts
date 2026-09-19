'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { notificationsApi, getErrorMessage } from '@/shared/api';
import type { CreateNotificationPayload } from '@/entities';
import { toast } from 'sonner';

const NOTIFICATIONS_QUERY_KEY = ['notifications'];

export const useNotifications = () => {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: NOTIFICATIONS_QUERY_KEY,
    queryFn: () => notificationsApi.list(),
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });

  const connectMutation = useMutation({
    mutationFn: (payload: CreateNotificationPayload) => notificationsApi.create(payload),
    onSuccess: async () => {
      toast.success('Destination connected');
      await invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const disconnectMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.delete(id),
    onSuccess: async () => {
      toast.success('Destination removed');
      await invalidate();
      // Rules may now point at a channel that no longer exists.
      await queryClient.invalidateQueries({ queryKey: ['notification-rules'] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const testMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.test(id),
    onSuccess: (result) => {
      if (result.ok) {
        toast.success(`Test delivered via ${result.channel} in ${result.durationMs}ms`);
        return;
      }
      if (result.suppressed) {
        toast.warning('Held back by this destination\u2019s quiet hours');
        return;
      }
      // Naming the reason is what makes a failed test actionable.
      toast.error(`Test failed: ${result.error ?? 'unknown error'}`);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const getTelegramLinkMutation = useMutation({
    mutationFn: () => notificationsApi.getTelegramConnectLink(),
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const getSlackUrlMutation = useMutation({
    mutationFn: () => notificationsApi.getSlackOAuthUrl(),
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const openTelegramConnect = async () => {
    const { url } = await getTelegramLinkMutation.mutateAsync();
    window.open(url, '_blank');
  };

  const openSlackConnect = async () => {
    const { url } = await getSlackUrlMutation.mutateAsync();
    window.location.href = url;
  };

  return {
    notifications: query.data ?? [],
    isLoading: query.isLoading,
    connect: connectMutation.mutateAsync,
    openTelegramConnect,
    openSlackConnect,
    disconnect: (id: string) => disconnectMutation.mutate(id),
    test: (id: string) => testMutation.mutate(id),
    isConnecting: connectMutation.isPending,
    isDisconnecting: disconnectMutation.isPending,
    testingId: testMutation.isPending ? testMutation.variables : null,
  };
};

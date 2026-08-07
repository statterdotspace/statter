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

  const connectEmailMutation = useMutation({
    mutationFn: (payload: CreateNotificationPayload) => notificationsApi.create(payload),
    onSuccess: async () => {
      toast.success('Email notifications connected');
      await invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const disconnectMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.delete(id),
    onSuccess: async () => {
      toast.success('Notification disconnected');
      await invalidate();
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

  const connectEmail = async (email: string) => {
    await connectEmailMutation.mutateAsync({
      channel: 'email',
      config: { email },
    });
  };

  const openTelegramConnect = async () => {
    const { url } = await getTelegramLinkMutation.mutateAsync();
    window.open(url, '_blank');
  };

  const openSlackConnect = async () => {
    const { url } = await getSlackUrlMutation.mutateAsync();
    window.location.href = url;
  };

  const disconnect = (id: string) => disconnectMutation.mutate(id);

  return {
    notifications: query.data ?? [],
    isLoading: query.isLoading,
    connectEmail,
    openTelegramConnect,
    openSlackConnect,
    disconnect,
    isConnectingEmail: connectEmailMutation.isPending,
    isConnectingTelegram: getTelegramLinkMutation.isPending,
    isConnectingSlack: getSlackUrlMutation.isPending,
    isDisconnecting: disconnectMutation.isPending,
  };
};

'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { notificationsApi, getErrorMessage } from '@/shared/api';
import type {
  CreateNotificationPayload,
  NotificationChannel,
  UpdateNotificationPayload,
} from '@/entities';
import { toast } from 'sonner';

const NOTIFICATIONS_QUERY_KEY = ['notifications'];

/** The reconciled set of changes an email-destinations dialog saves at once. */
export interface EmailDestinationsDiff {
  /** Brand-new addresses to connect. */
  create: string[];
  /** Existing destinations whose address the user edited. */
  update: { id: string; email: string }[];
  /** Destination ids the user removed. */
  remove: string[];
}

export const useNotifications = () => {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: NOTIFICATIONS_QUERY_KEY,
    queryFn: () => notificationsApi.list(),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });

  // Rules may now point at a channel that no longer exists.
  const invalidateRules = () => queryClient.invalidateQueries({ queryKey: ['notification-rules'] });

  const connectMutation = useMutation({
    mutationFn: (payload: CreateNotificationPayload) => notificationsApi.create(payload),
    onSuccess: async () => {
      toast.success('Destination connected');
      await invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateNotificationPayload }) =>
      notificationsApi.update(id, payload),
    onSuccess: async () => {
      toast.success('Destination updated');
      await invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const disconnectMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.delete(id),
    onSuccess: async () => {
      toast.success('Destination removed');
      await invalidate();
      await invalidateRules();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  // Email is the one channel that holds many destinations, so its dialog saves
  // creates, edits and removals together and reports the batch once.
  const saveEmailsMutation = useMutation({
    mutationFn: async (diff: EmailDestinationsDiff) => {
      await Promise.all([
        ...diff.create.map((email) =>
          notificationsApi.create({ channel: 'email', config: { email } })
        ),
        ...diff.update.map(({ id, email }) => notificationsApi.update(id, { config: { email } })),
        ...diff.remove.map((id) => notificationsApi.delete(id)),
      ]);
      return diff;
    },
    onSuccess: async (diff) => {
      toast.success('Email destinations saved');
      await invalidate();
      if (diff.remove.length > 0) {
        await invalidateRules();
      }
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  // What the plan allows when picking a channel. The API owns the matrix; the
  // dashboard only renders the locked cards it reports.
  const capabilitiesQuery = useQuery({
    queryKey: ['notifications', 'channel-capabilities'],
    queryFn: () => notificationsApi.channelCapabilities(),
    staleTime: 5 * 60 * 1000,
  });

  // A clearly-labelled sample through one destination, so a channel is proven
  // to work before an actual outage is the thing that tests it.
  const testMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.test(id),
    onSuccess: (result) => {
      if (result.ok) {
        toast.success(`Test notification delivered in ${result.durationMs}ms`);
        return;
      }
      if (result.suppressed) {
        toast.warning('Nothing was sent — this destination is inside its quiet hours');
        return;
      }
      toast.error(result.error ?? 'Test delivery failed');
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

  // Empty while the matrix is still loading, so no card flashes as locked.
  const lockedChannels: NotificationChannel[] =
    capabilitiesQuery.data && !capabilitiesQuery.data.chatChannels
      ? capabilitiesQuery.data.gatedChannels
      : [];

  return {
    notifications: query.data ?? [],
    isLoading: query.isLoading,
    lockedChannels,
    sendTest: (id: string) => testMutation.mutateAsync(id),
    isTesting: testMutation.isPending,
    connect: connectMutation.mutateAsync,
    update: (id: string, payload: UpdateNotificationPayload) =>
      updateMutation.mutateAsync({ id, payload }),
    disconnect: (id: string) => disconnectMutation.mutateAsync(id),
    saveEmails: saveEmailsMutation.mutateAsync,
    openTelegramConnect,
    openSlackConnect,
    isConnecting: connectMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDisconnecting: disconnectMutation.isPending,
    isSavingEmails: saveEmailsMutation.isPending,
  };
};

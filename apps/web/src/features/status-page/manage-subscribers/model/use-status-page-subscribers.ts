'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { statusPageKeys } from '@/entities/status-page';
import type { StatusPageSubscriberChannel } from '@/entities/status-page';
import { getErrorMessage, statusPageApi } from '@/shared/api';

export const useStatusPageSubscribers = (statusPageId: string) => {
  const queryClient = useQueryClient();
  const [channel, setChannel] = useState<StatusPageSubscriberChannel | 'all'>('all');

  const query = useQuery({
    queryKey: statusPageKeys.subscribers(statusPageId, {
      channel: channel === 'all' ? undefined : channel,
    }),
    queryFn: () =>
      statusPageApi.listSubscribers(statusPageId, {
        perPage: 100,
        channel: channel === 'all' ? undefined : channel,
      }),
  });

  const removeMutation = useMutation({
    mutationFn: (subscriberId: string) =>
      statusPageApi.removeSubscriber(statusPageId, subscriberId),
    onSuccess: async () => {
      toast.success('Subscriber removed');
      await queryClient.invalidateQueries({
        queryKey: statusPageKeys.detail(statusPageId),
      });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const subscribers = query.data?.data ?? [];

  return {
    subscribers,
    total: query.data?.meta.total ?? 0,
    confirmedCount: subscribers.filter((s) => s.status === 'confirmed').length,
    channel,
    setChannel,
    isLoading: query.isLoading,
    removeSubscriber: removeMutation.mutate,
    isRemoving: removeMutation.isPending,
  };
};

'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getErrorMessage, onCallScheduleApi } from '@/shared/api';
import type {
  CreateOnCallSchedulePayload,
  UpdateOnCallSchedulePayload,
} from '@/entities/on-call-schedule';

const SCHEDULES_QUERY_KEY = ['on-call-schedules'];

/** Daily, weekly or follow-the-sun rotations, with one-off overrides. */
export const useOnCallSchedules = () => {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: SCHEDULES_QUERY_KEY,
    queryFn: () => onCallScheduleApi.list(),
  });

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: SCHEDULES_QUERY_KEY });
    await queryClient.invalidateQueries({ queryKey: ['on-call-current'] });
  };

  const createMutation = useMutation({
    mutationFn: (payload: CreateOnCallSchedulePayload) => onCallScheduleApi.create(payload),
    onSuccess: async () => {
      toast.success('Rotation created');
      await invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateOnCallSchedulePayload }) =>
      onCallScheduleApi.update(id, payload),
    onSuccess: async () => {
      toast.success('Rotation updated');
      await invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => onCallScheduleApi.delete(id),
    onSuccess: async () => {
      toast.success('Rotation deleted');
      await invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return {
    schedules: query.data ?? [],
    isLoading: query.isLoading,
    create: createMutation.mutateAsync,
    update: (id: string, payload: UpdateOnCallSchedulePayload) =>
      updateMutation.mutateAsync({ id, payload }),
    remove: (id: string) => deleteMutation.mutateAsync(id),
    isSaving: createMutation.isPending || updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
};

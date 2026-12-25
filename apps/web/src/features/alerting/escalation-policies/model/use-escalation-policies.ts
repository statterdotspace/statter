'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { escalationPolicyApi, getErrorMessage } from '@/shared/api';
import type {
  CreateEscalationPolicyPayload,
  UpdateEscalationPolicyPayload,
} from '@/entities/escalation-policy';

const POLICIES_QUERY_KEY = ['escalation-policies'];

/**
 * Escalation ladders. Each tier fires only if the previous one stayed silent,
 * and an acknowledgement stops the whole chain.
 */
export const useEscalationPolicies = () => {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: POLICIES_QUERY_KEY,
    queryFn: () => escalationPolicyApi.list(),
  });

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: POLICIES_QUERY_KEY });
    // Rules render the policy they arm, so their labels go stale too.
    await queryClient.invalidateQueries({ queryKey: ['notification-rules'] });
  };

  const createMutation = useMutation({
    mutationFn: (payload: CreateEscalationPolicyPayload) => escalationPolicyApi.create(payload),
    onSuccess: async () => {
      toast.success('Escalation policy created');
      await invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateEscalationPolicyPayload }) =>
      escalationPolicyApi.update(id, payload),
    onSuccess: async () => {
      toast.success('Escalation policy updated');
      await invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => escalationPolicyApi.delete(id),
    onSuccess: async () => {
      toast.success('Escalation policy deleted');
      await invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return {
    policies: query.data ?? [],
    isLoading: query.isLoading,
    create: createMutation.mutateAsync,
    update: (id: string, payload: UpdateEscalationPolicyPayload) =>
      updateMutation.mutateAsync({ id, payload }),
    remove: (id: string) => deleteMutation.mutateAsync(id),
    isSaving: createMutation.isPending || updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
};

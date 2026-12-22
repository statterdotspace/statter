'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getErrorMessage, notificationRuleApi } from '@/shared/api';
import { useEnterpriseSlots } from '@/shared/lib/enterprise-slots';
import type {
  CreateNotificationRulePayload,
  UpdateNotificationRulePayload,
} from '@/entities/notification-rule';

const RULES_QUERY_KEY = ['notification-rules'];

/**
 * Routing rules decide where an incident goes instead of broadcasting to every
 * channel. They are evaluated by `order`, so the list is kept sorted here.
 */
export const useNotificationRules = () => {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: RULES_QUERY_KEY,
    queryFn: () => notificationRuleApi.list(),
  });
  const { useIssueTrackerTargetOptions } = useEnterpriseSlots();
  const { options: integrationTargets } = useIssueTrackerTargetOptions();

  const invalidate = () => queryClient.invalidateQueries({ queryKey: RULES_QUERY_KEY });

  const createMutation = useMutation({
    mutationFn: (payload: CreateNotificationRulePayload) => notificationRuleApi.create(payload),
    onSuccess: async () => {
      toast.success('Routing rule created');
      await invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateNotificationRulePayload }) =>
      notificationRuleApi.update(id, payload),
    onSuccess: async () => {
      toast.success('Routing rule updated');
      await invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => notificationRuleApi.delete(id),
    onSuccess: async () => {
      toast.success('Routing rule deleted');
      await invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const testMutation = useMutation({
    mutationFn: (id: string) => notificationRuleApi.test(id),
    onSuccess: (result) => {
      const delivered = result.results.filter((entry) => entry.ok);
      const suppressed = result.results.filter((entry) => entry.suppressed);
      const failed = result.results.filter((entry) => !entry.ok && !entry.suppressed);

      // Naming the channel is what makes a failed test actionable.
      if (failed.length > 0) {
        toast.error(
          `Test failed for ${failed.map((entry) => entry.channel).join(', ')}: ${failed[0].error ?? 'unknown error'}`
        );
        return;
      }

      // Silence is a deliberate outcome here, not a success — say which.
      if (delivered.length === 0 && suppressed.length > 0) {
        toast.warning(
          `Held back by quiet hours: ${suppressed.map((entry) => entry.channel).join(', ')}`
        );
        return;
      }

      toast.success(`Test sent to ${delivered.length} destination(s)`);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const rules = [...(query.data ?? [])].sort((left, right) => left.order - right.order);

  return {
    rules,
    integrationTargets,
    isLoading: query.isLoading,
    create: createMutation.mutateAsync,
    update: (id: string, payload: UpdateNotificationRulePayload) =>
      updateMutation.mutateAsync({ id, payload }),
    remove: (id: string) => deleteMutation.mutate(id),
    test: (id: string) => testMutation.mutate(id),
    isSaving: createMutation.isPending || updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
    testingId: testMutation.isPending ? testMutation.variables : null,
  };
};

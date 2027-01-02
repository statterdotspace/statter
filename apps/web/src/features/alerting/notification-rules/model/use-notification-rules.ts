'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getErrorMessage, notificationRuleApi } from '@/shared/api';
import { integrationProviderMeta, useAllIntegrationTargets } from '@/entities/integration';
import type {
  CreateNotificationRulePayload,
  NotificationRule,
  UpdateNotificationRulePayload,
} from '@/entities/notification-rule';
import { isCatchAll } from '../../shared/lib/describe';

const RULES_QUERY_KEY = ['notification-rules'];

/** Where a new rule goes: above the first catch-all that stops, or it could never match. */
const insertionIndex = (rules: NotificationRule[], payload: CreateNotificationRulePayload) => {
  if (!payload.conditions || isCatchAll(payload.conditions)) return rules.length;
  const blocker = rules.findIndex(
    (rule) => rule.enabled && !rule.continueEvaluating && isCatchAll(rule.conditions)
  );
  return blocker === -1 ? rules.length : blocker;
};

/**
 * Notification rules decide where an incident goes instead of broadcasting to
 * every channel. They are evaluated by `order`, so the list is kept sorted
 * here and moving a rule renumbers the whole list.
 */
export const useNotificationRules = () => {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: RULES_QUERY_KEY,
    queryFn: () => notificationRuleApi.list(),
  });
  const { data: allIntegrationTargets } = useAllIntegrationTargets();
  const integrationTargets = (allIntegrationTargets ?? []).map((target) => ({
    id: target.id,
    label: target.provider
      ? `${target.name} · ${integrationProviderMeta[target.provider].name}`
      : target.name,
  }));

  const rules = [...(query.data ?? [])].sort((left, right) => left.order - right.order);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: RULES_QUERY_KEY });

  /** Gives every rule its position as `order`, touching only the ones that moved. */
  const renumber = (ordered: NotificationRule[]) =>
    Promise.all(
      ordered.map((rule, index) =>
        rule.order === index ? null : notificationRuleApi.update(rule.id, { order: index })
      )
    );

  const createMutation = useMutation({
    mutationFn: async (payload: CreateNotificationRulePayload) => {
      const at = insertionIndex(rules, payload);
      const created = await notificationRuleApi.create({
        ...payload,
        order: (rules[rules.length - 1]?.order ?? -1) + 1,
      });
      if (at < rules.length) {
        await renumber([...rules.slice(0, at), created, ...rules.slice(at)]);
      }
      return created;
    },
    onSuccess: async () => {
      toast.success('Notification rule created');
      await invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateNotificationRulePayload }) =>
      notificationRuleApi.update(id, payload),
    onSuccess: async (rule, { payload }) => {
      const onlyToggled = Object.keys(payload).length === 1 && 'enabled' in payload;
      toast.success(
        onlyToggled
          ? `“${rule.name}” ${rule.enabled ? 'resumed' : 'paused'}`
          : 'Notification rule updated'
      );
      await invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const moveMutation = useMutation({
    mutationFn: ({ id, direction }: { id: string; direction: -1 | 1 }) => {
      const from = rules.findIndex((rule) => rule.id === id);
      const to = from + direction;
      if (from === -1 || to < 0 || to >= rules.length) return Promise.resolve([]);
      const ordered = [...rules];
      [ordered[from], ordered[to]] = [ordered[to], ordered[from]];
      return renumber(ordered);
    },
    onSuccess: invalidate,
    onError: async (error) => {
      toast.error(getErrorMessage(error));
      await invalidate();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => notificationRuleApi.delete(id),
    onSuccess: async () => {
      toast.success('Notification rule deleted');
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

  return {
    rules,
    integrationTargets,
    isLoading: query.isLoading,
    create: createMutation.mutateAsync,
    update: (id: string, payload: UpdateNotificationRulePayload) =>
      updateMutation.mutateAsync({ id, payload }),
    setEnabled: (id: string, enabled: boolean) =>
      updateMutation.mutate({ id, payload: { enabled } }),
    move: (id: string, direction: -1 | 1) => moveMutation.mutate({ id, direction }),
    remove: (id: string) => deleteMutation.mutateAsync(id),
    test: (id: string) => testMutation.mutate(id),
    isSaving: createMutation.isPending || updateMutation.isPending,
    isMoving: moveMutation.isPending,
    isDeleting: deleteMutation.isPending,
    testingId: testMutation.isPending ? testMutation.variables : null,
  };
};

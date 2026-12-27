// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { incidentSeverityLabel } from '@/entities/incident';
import {
  describeRuleConditions,
  describeTargetBehaviour,
  integrationContainerLabel,
  integrationKeys,
  integrationTargetSchema,
  rulesForTarget,
  targetLabels,
  useIntegrationContainers,
  useIntegrationFieldOptions,
  useIntegrationRoutingRules,
} from '@/proprietary/entities/integration';
import type {
  IntegrationConnection,
  IntegrationTarget,
  IntegrationTargetForm,
} from '@/proprietary/entities/integration';
import { getErrorMessage } from '@/shared/api';
import { integrationApi } from '@/proprietary/shared/api/integration-api';

const emptyForm = (): IntegrationTargetForm => ({
  name: '',
  containerId: '',
  severityMapping: {},
  labels: ['incident'],
  syncComments: false,
  onResolve: 'comment',
  reuseOpenIssueForMonitor: true,
  includeErrorDetails: false,
  enabled: true,
  createRule: true,
});

const toForm = (target: IntegrationTarget): IntegrationTargetForm => ({
  name: target.name,
  containerId: target.containerId,
  severityMapping: target.config.severityMapping ?? {},
  labels: target.config.labels ?? [],
  syncComments: target.config.syncComments,
  onResolve: target.config.onResolve,
  reuseOpenIssueForMonitor: target.config.reuseOpenIssueForMonitor,
  includeErrorDetails: target.config.includeErrorDetails ?? false,
  enabled: target.enabled,
  createRule: false,
});

/** The rule `createRule` adds on the server: SEV-1 and SEV-2 incidents, nothing else. */
const NEW_RULE_SEVERITIES = (['sev1', 'sev2'] as const).map(
  (severity) => incidentSeverityLabel[severity]
);

export const useConfigureIntegrationTarget = () => {
  const queryClient = useQueryClient();
  const [connection, setConnection] = useState<IntegrationConnection | null>(null);
  const [target, setTarget] = useState<IntegrationTarget | null>(null);
  const [containerQuery, setContainerQuery] = useState('');
  const [pendingRemoval, setPendingRemoval] = useState<IntegrationTarget | null>(null);
  const rulesQuery = useIntegrationRoutingRules();

  const form = useForm<IntegrationTargetForm>({
    resolver: zodResolver(integrationTargetSchema) as never,
    defaultValues: emptyForm(),
  });

  const values = form.watch();
  const containerId = values.containerId;
  const containersQuery = useIntegrationContainers(connection?.id ?? null, containerQuery);
  const fieldsQuery = useIntegrationFieldOptions(connection?.id ?? null, containerId);

  useEffect(() => {
    form.reset(target ? toForm(target) : emptyForm());
    setContainerQuery('');
  }, [connection, target, form]);

  const selectedContainer = containersQuery.data?.find((option) => option.id === containerId);
  const isPublicContainer = selectedContainer?.isPrivate === false;

  useEffect(() => {
    if (isPublicContainer && form.getValues('includeErrorDetails')) {
      form.setValue('includeErrorDetails', false, { shouldDirty: true });
    }
  }, [isPublicContainer, form]);

  const setValue = <K extends keyof IntegrationTargetForm>(
    key: K,
    value: IntegrationTargetForm[K]
  ) => form.setValue(key as never, value as never, { shouldDirty: true, shouldValidate: true });

  /** Creating with `createRule` and removing a target both change routing rules too. */
  const invalidate = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: integrationKeys.all }),
      queryClient.invalidateQueries({ queryKey: integrationKeys.routingRules() }),
    ]);

  const saveMutation = useMutation({
    mutationFn: (values: IntegrationTargetForm) => {
      const config = {
        severityMapping: Object.fromEntries(
          Object.entries(values.severityMapping).filter(([, value]) => Boolean(value))
        ),
        labels: values.labels,
        syncComments: values.syncComments,
        onResolve: values.onResolve,
        reuseOpenIssueForMonitor: values.reuseOpenIssueForMonitor,
        includeErrorDetails: isPublicContainer ? false : values.includeErrorDetails,
      };

      if (target) {
        return integrationApi.updateTarget(target.connectionId, target.id, {
          name: values.name?.trim() || undefined,
          enabled: values.enabled,
          config,
        });
      }

      const container = containersQuery.data?.find((option) => option.id === values.containerId);
      return integrationApi.createTarget(connection!.id, {
        name: values.name?.trim() || undefined,
        containerId: values.containerId,
        containerName: container?.name,
        enabled: values.enabled,
        createRule: values.createRule,
        config,
      });
    },
    onSuccess: async () => {
      toast.success(target ? 'Target updated' : 'Target added');
      await invalidate();
      setConnection(null);
      setTarget(null);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const removeMutation = useMutation({
    mutationFn: (next: IntegrationTarget) =>
      integrationApi.removeTarget(next.connectionId, next.id),
    onSuccess: async () => {
      toast.success('Target removed');
      setPendingRemoval(null);
      await invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const toggleMutation = useMutation({
    mutationFn: (next: IntegrationTarget) =>
      integrationApi.updateTarget(next.connectionId, next.id, { enabled: !next.enabled }),
    onSuccess: async (updated) => {
      toast.success(updated.enabled ? 'Target enabled' : 'Target disabled');
      await invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const submit = form.handleSubmit(async (values) => {
    await saveMutation.mutateAsync(values);
  });

  const routedRules = target ? rulesForTarget(rulesQuery.data ?? [], target.id) : [];
  const isRouted = target ? routedRules.length > 0 : values.createRule;
  const containerName = target
    ? (target.containerName ?? target.containerId)
    : (selectedContainer?.name ?? null);

  /** What the right-hand column says will happen, in the dialog's current state. */
  const preview = {
    provider: connection?.provider ?? null,
    containerName,
    title: values.name?.trim() || containerName || '',
    isRouted,
    enabled: values.enabled,
    when: target
      ? routedRules.length
        ? `When ${describeRuleConditions(routedRules[0]!.conditions)} opens`
        : null
      : values.createRule
        ? `When a ${NEW_RULE_SEVERITIES.join(' or ')} incident opens`
        : null,
    ruleNames: routedRules.map((rule) => rule.name),
    isLoadingRules: Boolean(target) && rulesQuery.isLoading,
    labels: targetLabels(values.labels, values.severityMapping),
    behaviour: describeTargetBehaviour({
      onResolve: values.onResolve,
      syncComments: values.syncComments,
      reuseOpenIssueForMonitor: values.reuseOpenIssueForMonitor,
      includeErrorDetails: isPublicContainer ? false : values.includeErrorDetails,
    }),
  };

  return {
    form,
    values,
    setValue,
    containerLabel: connection ? integrationContainerLabel[connection.provider] : 'Container',
    connection,
    target,
    isOpen: connection !== null,
    openForCreate: (next: IntegrationConnection) => {
      setTarget(null);
      setConnection(next);
    },
    openForEdit: (owner: IntegrationConnection, next: IntegrationTarget) => {
      setTarget(next);
      setConnection(owner);
    },
    handleOpenChange: (open: boolean) => {
      if (open) return;
      setConnection(null);
      setTarget(null);
    },
    containers: containersQuery.data ?? [],
    isPublicContainer,
    isLoadingContainers: containersQuery.isLoading,
    setContainerQuery,
    labelOptions: fieldsQuery.data?.labels ?? [],
    isLoadingLabels: fieldsQuery.isFetching,
    preview,
    submit,
    isSubmitting: saveMutation.isPending,
    pendingRemoval,
    pendingRemovalRuleCount: pendingRemoval
      ? (rulesQuery.data ?? []).filter((rule) =>
          rule.integrationTargetIds.includes(pendingRemoval.id)
        ).length
      : 0,
    requestRemove: (next: IntegrationTarget) => setPendingRemoval(next),
    handleRemoveOpenChange: (open: boolean) => {
      if (!open && !removeMutation.isPending) setPendingRemoval(null);
    },
    confirmRemove: () => {
      if (pendingRemoval) removeMutation.mutate(pendingRemoval);
    },
    isRemoving: removeMutation.isPending,
    toggleEnabled: (next: IntegrationTarget) => toggleMutation.mutate(next),
    togglingId: toggleMutation.isPending ? (toggleMutation.variables?.id ?? null) : null,
  };
};

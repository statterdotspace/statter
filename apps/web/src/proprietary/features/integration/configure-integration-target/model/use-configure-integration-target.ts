// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import {
  integrationContainerLabel,
  integrationKeys,
  integrationTargetSchema,
  useIntegrationContainers,
  useIntegrationFieldOptions,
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

export const useConfigureIntegrationTarget = () => {
  const queryClient = useQueryClient();
  const [connection, setConnection] = useState<IntegrationConnection | null>(null);
  const [target, setTarget] = useState<IntegrationTarget | null>(null);
  const [containerQuery, setContainerQuery] = useState('');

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

  const invalidate = () => queryClient.invalidateQueries({ queryKey: integrationKeys.all });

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
      await invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const submit = form.handleSubmit(async (values) => {
    await saveMutation.mutateAsync(values);
  });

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
    submit,
    isSubmitting: saveMutation.isPending,
    remove: (next: IntegrationTarget) => removeMutation.mutate(next),
    isRemoving: removeMutation.isPending,
  };
};

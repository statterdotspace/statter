'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { createMonitorSchema } from '@/entities';
import { getErrorMessage, monitorApi } from '@/shared/api';
import type { EditMonitorPayload } from '../../shared/model/types';
import { toast } from 'sonner';

const editMonitorSchema = createMonitorSchema;

const editMonitorDefaults: EditMonitorPayload = {
  name: '',
  description: '',
  url: '',
  type: 'https',
  region: 'eu',
  intervalSeconds: 60,
  failureThreshold: 3,
  recoveryThreshold: 3,
  timeoutMs: 10000,
  expectedStatus: 200,
  status: 'active',
  sloTargetPct: 99.9,
  environment: 'production',
  parentId: null,
  tags: [],
  latencyBudget: null,
  config: {},
};

interface UseEditMonitorOptions {
  monitorId: string;
}

const useEditMonitor = ({ monitorId }: UseEditMonitorOptions) => {
  const router = useRouter();
  const params = useParams<{ workspaceSlug: string }>();
  const queryClient = useQueryClient();

  const monitorQuery = useQuery({
    queryKey: ['monitor', monitorId],
    queryFn: () => monitorApi.getById(monitorId),
    enabled: Boolean(monitorId),
  });
  const monitor = monitorQuery.data ?? null;

  const updateMutation = useMutation({
    mutationFn: (payload: EditMonitorPayload) => monitorApi.update(monitorId, payload),
    onSuccess: async () => {
      toast.success('Monitor updated');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['monitors'] }),
        queryClient.invalidateQueries({ queryKey: ['monitor', monitorId] }),
      ]);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const form = useForm<EditMonitorPayload>({
    resolver: zodResolver(editMonitorSchema) as never,
    defaultValues: editMonitorDefaults,
  });

  useEffect(() => {
    if (!monitor) {
      return;
    }

    form.reset({
      name: monitor.name,
      description: monitor.description ?? '',
      url: monitor.url ?? '',
      type: monitor.type,
      region: monitor.region,
      intervalSeconds: monitor.intervalSeconds,
      failureThreshold: monitor.failureThreshold ?? 3,
      recoveryThreshold: monitor.recoveryThreshold ?? 3,
      timeoutMs: monitor.timeoutMs,
      expectedStatus: monitor.expectedStatus ?? undefined,
      status: monitor.status,
      sloTargetPct: monitor.sloTargetPct ?? 99.9,
      environment: monitor.environment ?? 'production',
      parentId: monitor.parentId ?? null,
      tags: monitor.tags ?? [],
      latencyBudget: monitor.latencyBudget ?? null,
      config: (monitor.config ?? {}) as EditMonitorPayload['config'],
    });
  }, [monitor]);

  const monitorsHref = `/${params.workspaceSlug}/monitors`;

  const handleCancel = () => {
    if (form.formState.isDirty && !window.confirm('Discard unsaved changes to this monitor?')) {
      return;
    }
    router.push(monitorsHref);
  };

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      await updateMutation.mutateAsync(values);
      router.push(monitorsHref);
    } catch {
      // Mutation hook handles toast errors.
    }
  });

  return {
    form,
    monitor,
    isLoading: monitorQuery.isLoading,
    isNotFound: monitorQuery.isError,
    handleSubmit,
    handleCancel,
    isDirty: form.formState.isDirty,
    isSubmitting: updateMutation.isPending,
  };
};

export { useEditMonitor };

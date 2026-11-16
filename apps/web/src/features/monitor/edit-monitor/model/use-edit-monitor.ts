'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { createMonitorSchema } from '@/entities';
import { getErrorMessage, monitorApi } from '@/shared/api';
import type { MonitorFormValues } from '../../shared/model/types';
import type { Monitor } from '@/entities';
import { toast } from 'sonner';

const editMonitorSchema = createMonitorSchema;

const editMonitorDefaults: MonitorFormValues = {
  name: '',
  description: '',
  url: '',
  type: 'https',
  regions: ['eu'],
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

const mapMonitorToFormValues = (monitor: Monitor): MonitorFormValues => ({
  name: monitor.name,
  description: monitor.description ?? '',
  url: monitor.url ?? '',
  type: monitor.type,
  regions: monitor.regions ?? [],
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
  config: (monitor.config ?? {}) as MonitorFormValues['config'],
});

interface UseEditMonitorOptions {
  monitorId: string;
  /** Called after a successful update, or when the user cancels. */
  onClose: () => void;
}

const useEditMonitor = ({ monitorId, onClose }: UseEditMonitorOptions) => {
  const queryClient = useQueryClient();

  const monitorQuery = useQuery({
    queryKey: ['monitor', monitorId],
    queryFn: () => monitorApi.getById(monitorId),
    enabled: Boolean(monitorId),
  });
  const monitor = monitorQuery.data ?? null;

  const updateMutation = useMutation({
    mutationFn: (payload: MonitorFormValues) => monitorApi.update(monitorId, payload),
    onSuccess: async () => {
      toast.success('Monitor updated');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['monitors'] }),
        queryClient.invalidateQueries({ queryKey: ['monitor', monitorId] }),
      ]);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const form = useForm<MonitorFormValues>({
    resolver: zodResolver(editMonitorSchema),
    defaultValues: editMonitorDefaults,
    values: monitor ? mapMonitorToFormValues(monitor) : undefined,
  });

  const handleCancel = () => {
    if (form.formState.isDirty && !window.confirm('Discard unsaved changes to this monitor?')) {
      return;
    }
    onClose();
  };

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      await updateMutation.mutateAsync(values);
      onClose();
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

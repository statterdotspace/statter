'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { createMonitorSchema } from '@/entities';
import type { Monitor } from '@/entities';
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
  parentId: null,
  tags: [],
  config: {},
};

interface UseEditMonitorOptions {
  monitorId?: string;
}

const useEditMonitor = ({ monitorId }: UseEditMonitorOptions = {}) => {
  const queryClient = useQueryClient();
  const [editingMonitor, setEditingMonitor] = useState<Monitor | null>(null);
  const updateMutation = useMutation({
    mutationFn: ({ monitorId: id, payload }: { monitorId: string; payload: EditMonitorPayload }) =>
      monitorApi.update(id, payload),
    onSuccess: async () => {
      toast.success('Monitor updated');
      await queryClient.invalidateQueries({ queryKey: ['monitors'] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const form = useForm<EditMonitorPayload>({
    resolver: zodResolver(editMonitorSchema) as never,
    defaultValues: editMonitorDefaults,
  });

  const reset = () => {
    form.reset(editMonitorDefaults);
  };

  const close = () => {
    setEditingMonitor(null);
    reset();
  };

  const openForEdit = (monitor: Monitor) => {
    setEditingMonitor(monitor);
  };

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      close();
    }
  };

  useEffect(() => {
    if (!editingMonitor) {
      reset();
      return;
    }

    form.reset({
      name: editingMonitor.name,
      description: editingMonitor.description ?? '',
      url: editingMonitor.url ?? '',
      type: editingMonitor.type,
      region: editingMonitor.region,
      intervalSeconds: editingMonitor.intervalSeconds,
      failureThreshold: editingMonitor.failureThreshold ?? 3,
      recoveryThreshold: editingMonitor.recoveryThreshold ?? 3,
      timeoutMs: editingMonitor.timeoutMs,
      expectedStatus: editingMonitor.expectedStatus ?? undefined,
      status: editingMonitor.status,
      sloTargetPct: editingMonitor.sloTargetPct ?? 99.9,
      parentId: editingMonitor.parentId ?? null,
      tags: editingMonitor.tags ?? [],
      config: (editingMonitor.config ?? {}) as EditMonitorPayload['config'],
    });
  }, [editingMonitor]);

  const handleSubmit = form.handleSubmit(async (values) => {
    const targetMonitorId = editingMonitor?.id ?? monitorId;
    if (!targetMonitorId) {
      return;
    }

    try {
      await updateMutation.mutateAsync({
        monitorId: targetMonitorId,
        payload: values,
      });

      close();
    } catch {
      // Mutation hook handles toast errors.
    }
  });

  return {
    form,
    monitor: editingMonitor,
    isOpen: Boolean(editingMonitor),
    handleOpenChange,
    handleSubmit,
    openForEdit,
    close,
    reset,
    isSubmitting: updateMutation.isPending,
  };
};

export { useEditMonitor };

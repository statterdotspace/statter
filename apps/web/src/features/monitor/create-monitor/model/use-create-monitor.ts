'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { monitorApi } from '@/shared/api';
import { createMonitorSchema } from '@/entities';
import { createMonitorDefaults } from '@/entities/monitor';
import type { CreateMonitorPayload, Monitor } from '@/entities';
import { toast } from 'sonner';

interface UseCreateMonitorOptions {
  /** Called after a successful create, or when the user cancels. */
  onClose: () => void;
}

const useCreateMonitor = ({ onClose }: UseCreateMonitorOptions) => {
  const queryClient = useQueryClient();

  // A freshly created heartbeat monitor stays on screen so its ping URL can be
  // shown and copied before the dialog closes.
  const [createdHeartbeat, setCreatedHeartbeat] = useState<Monitor | null>(null);

  const form = useForm<CreateMonitorPayload>({
    resolver: zodResolver(createMonitorSchema),
    defaultValues: createMonitorDefaults,
  });

  const createMutation = useMutation({
    mutationFn: (payload: CreateMonitorPayload) => monitorApi.create(payload),
    onSuccess: async () => {
      toast.success('Monitor created');
      await queryClient.invalidateQueries({ queryKey: ['monitors'] });
    },
  });

  const resetAndClose = () => {
    form.reset(createMonitorDefaults);
    setCreatedHeartbeat(null);
    onClose();
  };

  const handleCancel = () => {
    if (
      form.formState.isDirty &&
      !createdHeartbeat &&
      !window.confirm('Discard this monitor? Your changes will be lost.')
    ) {
      return;
    }
    resetAndClose();
  };

  const handleSubmit = form.handleSubmit(async (values) => {
    const monitor = await createMutation.mutateAsync(values);
    // Heartbeat: reveal the ping URL instead of closing immediately.
    if (monitor.type === 'heartbeat') {
      setCreatedHeartbeat(monitor);
      return;
    }
    resetAndClose();
  });

  return {
    form,
    handleSubmit,
    handleCancel,
    createdHeartbeat,
    finish: resetAndClose,
    isDirty: form.formState.isDirty,
    isSubmitting: createMutation.isPending,
  };
};

export { useCreateMonitor };

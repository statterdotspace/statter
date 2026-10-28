'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { monitorApi } from '@/shared/api';
import { createMonitorSchema } from '@/entities';
import { createMonitorDefaults } from '@/entities/monitor';
import type { CreateMonitorPayload } from '@/entities';
import { toast } from 'sonner';

interface UseCreateMonitorOptions {
  /** Called after a successful create, or when the user cancels. */
  onClose: () => void;
}

const useCreateMonitor = ({ onClose }: UseCreateMonitorOptions) => {
  const queryClient = useQueryClient();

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

  const handleCancel = () => {
    if (
      form.formState.isDirty &&
      !window.confirm('Discard this monitor? Your changes will be lost.')
    ) {
      return;
    }
    onClose();
  };

  const handleSubmit = form.handleSubmit(async (values) => {
    await createMutation.mutateAsync(values);
    form.reset(createMonitorDefaults);
    onClose();
  });

  return {
    form,
    handleSubmit,
    handleCancel,
    isDirty: form.formState.isDirty,
    isSubmitting: createMutation.isPending,
  };
};

export { useCreateMonitor };

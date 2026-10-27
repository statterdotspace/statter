'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { getErrorMessage, monitorApi } from '@/shared/api';
import { createMonitorSchema } from '@/entities';
import { createMonitorDefaults } from '@/entities/monitor';
import type { CreateMonitorPayload } from '@/entities';
import { toast } from 'sonner';

const useCreateMonitor = () => {
  const router = useRouter();
  const params = useParams<{ workspaceSlug: string }>();
  const queryClient = useQueryClient();

  const form = useForm<CreateMonitorPayload>({
    resolver: zodResolver(createMonitorSchema) as never,
    defaultValues: createMonitorDefaults,
  });

  const createMutation = useMutation({
    mutationFn: (payload: CreateMonitorPayload) => monitorApi.create(payload),
    onSuccess: async () => {
      toast.success('Monitor created');
      await queryClient.invalidateQueries({ queryKey: ['monitors'] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const monitorsHref = `/${params.workspaceSlug}/monitors`;

  const handleCancel = () => {
    if (
      form.formState.isDirty &&
      !window.confirm('Discard this monitor? Your changes will be lost.')
    ) {
      return;
    }
    router.push(monitorsHref);
  };

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      await createMutation.mutateAsync(values);
      router.push(monitorsHref);
    } catch {
      // Mutation hook handles toast errors.
    }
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

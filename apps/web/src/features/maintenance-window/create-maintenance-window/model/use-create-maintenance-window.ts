'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { createMaintenanceWindowSchema } from '@/entities/maintenance-window';
import type { CreateMaintenanceWindowForm } from '@/entities/maintenance-window';
import { getErrorMessage, maintenanceWindowApi } from '@/shared/api';
import { useTimezone } from '@/shared/lib/date';
import { buildMaintenanceDefaults, maintenanceFormToPayload } from '../../shared/model/mapping';

export const useCreateMaintenanceWindow = () => {
  const queryClient = useQueryClient();
  const timezone = useTimezone();
  const [isOpen, setIsOpen] = useState(false);

  const form = useForm<CreateMaintenanceWindowForm>({
    resolver: zodResolver(createMaintenanceWindowSchema) as never,
    defaultValues: buildMaintenanceDefaults(timezone),
  });

  const mutation = useMutation({
    mutationFn: async (values: CreateMaintenanceWindowForm) =>
      maintenanceWindowApi.create(maintenanceFormToPayload(values, timezone)),
    onSuccess: async () => {
      toast.success('Maintenance window scheduled');
      await queryClient.invalidateQueries({ queryKey: ['maintenance-windows'] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const handleOpenChange = (open: boolean) => {
    if (!open) form.reset(buildMaintenanceDefaults(timezone));
    setIsOpen(open);
  };

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      await mutation.mutateAsync(values);
      handleOpenChange(false);
    } catch {
      // toast handled
    }
  });

  return {
    form,
    isOpen,
    handleOpenChange,
    handleSubmit,
    isSubmitting: mutation.isPending,
  };
};

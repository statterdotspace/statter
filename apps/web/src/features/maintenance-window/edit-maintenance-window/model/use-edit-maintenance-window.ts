'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { createMaintenanceWindowSchema } from '@/entities/maintenance-window';
import type {
  CreateMaintenanceWindowForm,
  MaintenanceWindow,
} from '@/entities/maintenance-window';
import { getErrorMessage, maintenanceWindowApi } from '@/shared/api';
import { useTimezone } from '@/shared/lib/date';
import {
  buildMaintenanceDefaults,
  maintenanceFormToPayload,
  maintenanceWindowToForm,
} from '../../shared/model/mapping';

export const useEditMaintenanceWindow = () => {
  const queryClient = useQueryClient();
  const timezone = useTimezone();
  const [editingWindow, setEditingWindow] = useState<MaintenanceWindow | null>(null);

  const form = useForm<CreateMaintenanceWindowForm>({
    resolver: zodResolver(createMaintenanceWindowSchema) as never,
    defaultValues: buildMaintenanceDefaults(timezone),
  });

  useEffect(() => {
    if (editingWindow) form.reset(maintenanceWindowToForm(editingWindow, timezone));
  }, [editingWindow, form, timezone]);

  const mutation = useMutation({
    mutationFn: async ({ id, values }: { id: string; values: CreateMaintenanceWindowForm }) =>
      maintenanceWindowApi.update(id, maintenanceFormToPayload(values, timezone)),
    onSuccess: async () => {
      toast.success('Maintenance window updated');
      await queryClient.invalidateQueries({ queryKey: ['maintenance-windows'] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const openForEdit = (window: MaintenanceWindow) => setEditingWindow(window);

  const handleOpenChange = (open: boolean) => {
    if (!open) setEditingWindow(null);
  };

  const handleSubmit = form.handleSubmit(async (values) => {
    if (!editingWindow) return;
    try {
      await mutation.mutateAsync({ id: editingWindow.id, values });
      setEditingWindow(null);
    } catch {
      // toast handled
    }
  });

  return {
    form,
    isOpen: editingWindow !== null,
    openForEdit,
    handleOpenChange,
    handleSubmit,
    isSubmitting: mutation.isPending,
  };
};

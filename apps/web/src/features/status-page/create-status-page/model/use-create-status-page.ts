'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { createStatusPageSchema, statusPageKeys } from '@/entities/status-page';
import type { CreateStatusPageForm, StatusPage } from '@/entities/status-page';
import { getErrorMessage, statusPageApi } from '@/shared/api';

const defaultValues: CreateStatusPageForm = {
  name: '',
  slug: '',
  headline: '',
  description: '',
};

export const useCreateStatusPage = (onCreated?: (statusPage: StatusPage) => void) => {
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);

  const form = useForm<CreateStatusPageForm>({
    resolver: zodResolver(createStatusPageSchema) as never,
    defaultValues,
  });

  const mutation = useMutation({
    mutationFn: (values: CreateStatusPageForm) =>
      statusPageApi.create({
        name: values.name,
        // An empty slug means "derive one from the name" on the server.
        slug: values.slug || undefined,
        headline: values.headline || undefined,
        description: values.description || undefined,
      }),
    onSuccess: async (statusPage) => {
      toast.success('Status page created');
      await queryClient.invalidateQueries({ queryKey: statusPageKeys.lists() });
      onCreated?.(statusPage);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const handleOpenChange = (open: boolean) => {
    if (!open) form.reset(defaultValues);
    setIsOpen(open);
  };

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      await mutation.mutateAsync(values);
      handleOpenChange(false);
    } catch {
      // Surfaced by the mutation's error toast.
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

'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { createTagSchema, tagKeys } from '@/entities/tag';
import type { CreateTagForm, Tag } from '@/entities/tag';
import { getErrorMessage, tagApi } from '@/shared/api';

interface UseCreateTagOptions {
  /** Fired after a tag is created — e.g. to select it in a picker. */
  onCreated?: (tag: Tag) => void;
  /** Prefill the name field (used when created from a picker's search query). */
  defaultName?: string;
}

export const useCreateTag = ({ onCreated, defaultName = '' }: UseCreateTagOptions = {}) => {
  const queryClient = useQueryClient();

  const form = useForm<CreateTagForm>({
    resolver: zodResolver(createTagSchema) as never,
    defaultValues: { name: defaultName, color: '' },
  });

  // Keep the name in sync when the picker opens the dialog with a new query.
  useEffect(() => {
    form.reset({ name: defaultName, color: '' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultName]);

  const mutation = useMutation({
    mutationFn: (values: CreateTagForm) =>
      tagApi.create({ name: values.name, color: values.color ? values.color : undefined }),
    onSuccess: async (tag) => {
      toast.success('Tag created');
      await queryClient.invalidateQueries({ queryKey: tagKeys.all });
      onCreated?.(tag);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const submit = form.handleSubmit(async (values) => {
    await mutation.mutateAsync(values);
  });

  return {
    form,
    submit,
    isSubmitting: mutation.isPending,
    reset: () => form.reset({ name: defaultName, color: '' }),
  };
};

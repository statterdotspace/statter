'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { tagKeys, updateTagSchema } from '@/entities/tag';
import type { Tag, UpdateTagForm } from '@/entities/tag';
import { getErrorMessage, tagApi } from '@/shared/api';

export const useEditTag = () => {
  const queryClient = useQueryClient();
  const [tag, setTag] = useState<Tag | null>(null);

  const form = useForm<UpdateTagForm>({
    resolver: zodResolver(updateTagSchema) as never,
    defaultValues: { name: '', color: '' },
  });

  // Prefill the form each time a different tag is opened for editing.
  useEffect(() => {
    if (tag) form.reset({ name: tag.name, color: (tag.color ?? '') as UpdateTagForm['color'] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tag]);

  const mutation = useMutation({
    mutationFn: (values: UpdateTagForm) => {
      if (!tag) throw new Error('No tag selected');
      return tagApi.update(tag.id, {
        name: values.name,
        color: values.color ? values.color : null,
      });
    },
    onSuccess: async () => {
      toast.success('Tag updated');
      await queryClient.invalidateQueries({ queryKey: tagKeys.all });
      setTag(null);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const submit = form.handleSubmit(async (values) => {
    await mutation.mutateAsync(values);
  });

  return {
    tag,
    isOpen: Boolean(tag),
    openForEdit: (next: Tag) => setTag(next),
    handleOpenChange: (open: boolean) => {
      if (!open) setTag(null);
    },
    form,
    submit,
    isSubmitting: mutation.isPending,
  };
};

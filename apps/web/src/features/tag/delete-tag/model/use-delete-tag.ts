'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { tagKeys } from '@/entities/tag';
import type { Tag } from '@/entities/tag';
import { getErrorMessage, tagApi } from '@/shared/api';

export const useDeleteTag = () => {
  const queryClient = useQueryClient();
  const [tag, setTag] = useState<Tag | null>(null);

  const mutation = useMutation({
    mutationFn: (id: string) => tagApi.remove(id),
    onSuccess: async () => {
      toast.success('Tag deleted');
      await queryClient.invalidateQueries({ queryKey: tagKeys.all });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const handleConfirm = async () => {
    if (!tag) return;
    try {
      await mutation.mutateAsync(tag.id);
      setTag(null);
    } catch {
      // toast handled
    }
  };

  return {
    tag,
    isOpen: Boolean(tag),
    openForDelete: (next: Tag) => setTag(next),
    handleOpenChange: (open: boolean) => {
      if (!open) setTag(null);
    },
    handleConfirm,
    isSubmitting: mutation.isPending,
  };
};

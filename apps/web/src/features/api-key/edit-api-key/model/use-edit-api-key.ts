'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { apiKeyKeys, updateApiKeySchema } from '@/entities/api-key';
import type { ApiKey, UpdateApiKeyForm } from '@/entities/api-key';
import { apiKeyApi, getErrorMessage } from '@/shared/api';

export const useEditApiKey = () => {
  const queryClient = useQueryClient();
  const [apiKey, setApiKey] = useState<ApiKey | null>(null);

  const form = useForm<UpdateApiKeyForm>({
    resolver: zodResolver(updateApiKeySchema) as never,
    defaultValues: { name: '', scopes: [] },
  });

  // Prefill each time a different key is opened for editing.
  useEffect(() => {
    if (apiKey) form.reset({ name: apiKey.name, scopes: apiKey.scopes });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey]);

  const mutation = useMutation({
    mutationFn: (values: UpdateApiKeyForm) => {
      if (!apiKey) throw new Error('No API key selected');
      return apiKeyApi.update(apiKey.id, { name: values.name, scopes: values.scopes });
    },
    onSuccess: async () => {
      toast.success('API key updated');
      await queryClient.invalidateQueries({ queryKey: apiKeyKeys.all });
      setApiKey(null);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const submit = form.handleSubmit(async (values) => {
    await mutation.mutateAsync(values);
  });

  return {
    apiKey,
    isOpen: Boolean(apiKey),
    openForEdit: (next: ApiKey) => setApiKey(next),
    handleOpenChange: (open: boolean) => {
      if (!open) setApiKey(null);
    },
    form,
    submit,
    isSubmitting: mutation.isPending,
  };
};

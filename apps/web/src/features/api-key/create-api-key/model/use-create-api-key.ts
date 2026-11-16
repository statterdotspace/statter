'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { apiKeyKeys, createApiKeySchema, expiryDays } from '@/entities/api-key';
import type { CreateApiKeyForm, CreatedApiKey } from '@/entities/api-key';
import { apiKeyApi, getErrorMessage } from '@/shared/api';

interface UseCreateApiKeyOptions {
  /** Hands the plaintext token to the caller — its only chance to show it. */
  onCreated?: (apiKey: CreatedApiKey) => void;
}

const DEFAULT_VALUES: CreateApiKeyForm = { name: '', scopes: [], expiry: 'never' };

export const useCreateApiKey = ({ onCreated }: UseCreateApiKeyOptions = {}) => {
  const queryClient = useQueryClient();

  const form = useForm<CreateApiKeyForm>({
    resolver: zodResolver(createApiKeySchema) as never,
    defaultValues: DEFAULT_VALUES,
  });

  const mutation = useMutation({
    mutationFn: (values: CreateApiKeyForm) => {
      const days = expiryDays(values.expiry);

      return apiKeyApi.create({
        name: values.name,
        scopes: values.scopes,
        ...(days ? { expiresInDays: days } : {}),
      });
    },
    onSuccess: async (apiKey) => {
      await queryClient.invalidateQueries({ queryKey: apiKeyKeys.all });
      form.reset(DEFAULT_VALUES);
      onCreated?.(apiKey);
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
    reset: () => form.reset(DEFAULT_VALUES),
  };
};

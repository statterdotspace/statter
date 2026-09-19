'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { subscribeSchema } from '@/lib/status-page';
import type { StatusPageSubscriberChannel, SubscribeForm } from '@/lib/status-page';
import { getErrorMessage, publicStatusPageApi } from '@/lib/api';

export const useSubscribeToStatusPage = (
  slug: string,
  channels: StatusPageSubscriberChannel[]
) => {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedComponentIds, setSelectedComponentIds] = useState<string[]>([]);
  const [result, setResult] = useState<'confirmed' | 'pending_confirmation' | null>(null);

  const form = useForm<SubscribeForm>({
    resolver: zodResolver(subscribeSchema) as never,
    defaultValues: { channel: channels[0] ?? 'email', target: '' },
  });

  const mutation = useMutation({
    mutationFn: (values: SubscribeForm) =>
      publicStatusPageApi.subscribe(slug, {
        channel: values.channel,
        target: values.target.trim(),
        // An empty selection means "everything", which keeps working as the
        // operator adds components later.
        componentIds: selectedComponentIds.length ? selectedComponentIds : undefined,
      }),
    onSuccess: (response) => setResult(response.status),
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      form.reset({ channel: channels[0] ?? 'email', target: '' });
      setSelectedComponentIds([]);
      setResult(null);
    }
    setIsOpen(open);
  };

  const toggleComponent = (componentId: string) => {
    setSelectedComponentIds((current) =>
      current.includes(componentId)
        ? current.filter((id) => id !== componentId)
        : [...current, componentId]
    );
  };

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      await mutation.mutateAsync(values);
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
    selectedComponentIds,
    toggleComponent,
    result,
  };
};

'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { customDomainSchema, statusPageKeys } from '@/entities/status-page';
import type { CustomDomainForm } from '@/entities/status-page';
import { getErrorMessage, statusPageApi } from '@/shared/api';

export const useCustomDomain = (statusPageId: string) => {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: statusPageKeys.domain(statusPageId),
    queryFn: () => statusPageApi.getDomain(statusPageId),
  });

  const form = useForm<CustomDomainForm>({
    resolver: zodResolver(customDomainSchema) as never,
    values: { customDomain: query.data?.statusPage.customDomain ?? '' },
  });

  const syncCaches = async (statusPage: { id: string }) => {
    await queryClient.invalidateQueries({ queryKey: statusPageKeys.domain(statusPage.id) });
    await queryClient.invalidateQueries({ queryKey: statusPageKeys.detail(statusPage.id) });
  };

  const setMutation = useMutation({
    mutationFn: (values: CustomDomainForm) =>
      statusPageApi.setDomain(statusPageId, values.customDomain),
    onSuccess: async (result) => {
      toast.success('Domain saved — add the DNS records below');
      await syncCaches(result.statusPage);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const verifyMutation = useMutation({
    mutationFn: () => statusPageApi.verifyDomain(statusPageId),
    onSuccess: async (result) => {
      if (result.statusPage.domainStatus === 'active') {
        toast.success('Domain verified — a certificate will be issued shortly');
      } else {
        // DNS propagation is slow; the error field explains what is still missing.
        toast.message(result.statusPage.domainError ?? 'DNS records not visible yet');
      }
      await syncCaches(result.statusPage);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const removeMutation = useMutation({
    mutationFn: () => statusPageApi.removeDomain(statusPageId),
    onSuccess: async (statusPage) => {
      toast.success('Custom domain removed');
      form.reset({ customDomain: '' });
      await syncCaches(statusPage);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      await setMutation.mutateAsync(values);
    } catch {
      // Surfaced by the mutation's error toast.
    }
  });

  return {
    form,
    handleSubmit,
    statusPage: query.data?.statusPage ?? null,
    instructions: query.data?.instructions ?? null,
    isLoading: query.isLoading,
    verify: verifyMutation.mutate,
    isVerifying: verifyMutation.isPending,
    removeDomain: removeMutation.mutate,
    isRemoving: removeMutation.isPending,
    isSaving: setMutation.isPending,
  };
};

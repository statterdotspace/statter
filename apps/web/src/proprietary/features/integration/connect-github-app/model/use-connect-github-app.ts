// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { removeTrailingSlashes } from '@statter/utils';
import { GITHUB_DEFAULT_URL, githubAppSchema, hostOfUrl } from '@/proprietary/entities/integration';
import type { GithubAppForm, IntegrationConnection } from '@/proprietary/entities/integration';
import { getErrorMessage } from '@/shared/api';
import { integrationApi } from '@/proprietary/shared/api/integration-api';
import { redirectToProvider } from '@/shared/lib/redirect-to-provider';

const DEFAULT_VALUES: GithubAppForm = { baseUrl: GITHUB_DEFAULT_URL, organization: false, org: '' };

export const useConnectGithubApp = () => {
  const [isOpen, setIsOpen] = useState(false);

  const form = useForm<GithubAppForm>({
    resolver: zodResolver(githubAppSchema) as never,
    defaultValues: DEFAULT_VALUES,
  });

  const startMutation = useMutation({
    mutationFn: (values: GithubAppForm) => {
      const baseUrl = removeTrailingSlashes(values.baseUrl.trim());
      return integrationApi.startGithubApp({
        ...(baseUrl && baseUrl !== GITHUB_DEFAULT_URL ? { baseUrl } : {}),
        ...(values.organization && values.org?.trim() ? { org: values.org.trim() } : {}),
      });
    },
    onSuccess: redirectToProvider,
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const continueMutation = useMutation({
    mutationFn: (connection: IntegrationConnection) =>
      integrationApi.continueGithubApp(connection.id),
    onSuccess: redirectToProvider,
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const isOrganization = form.watch('organization');
  const baseUrl = form.watch('baseUrl');
  const org = form.watch('org');

  const submit = form.handleSubmit(async (values) => {
    await startMutation.mutateAsync(values);
  });

  return {
    form,
    isOrganization,
    /** What the preview says will be created, from the form as typed. */
    preview: {
      host: hostOfUrl(baseUrl) ?? 'github.com',
      owner: isOrganization
        ? org?.trim()
          ? `the ${org.trim()} organization`
          : 'an organization'
        : 'your personal account',
    },
    setOrganization: (checked: boolean) =>
      form.setValue('organization', checked, { shouldValidate: true }),
    isOpen,
    open: () => {
      form.reset(DEFAULT_VALUES);
      setIsOpen(true);
    },
    close: () => setIsOpen(false),
    submit,
    isSubmitting: startMutation.isPending || startMutation.isSuccess,
    continueSetup: (connection: IntegrationConnection) => continueMutation.mutate(connection),
    continuingId: continueMutation.isPending ? continueMutation.variables?.id : null,
  };
};

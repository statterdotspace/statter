// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { removeTrailingSlashes } from '@statter/utils';
import {
  GITLAB_DEFAULT_URL,
  gitlabAppSchema,
  hostOfUrl,
  useIntegrationCapabilities,
} from '@/proprietary/entities/integration';
import type { GitlabAppForm, IntegrationConnection } from '@/proprietary/entities/integration';
import { getErrorMessage } from '@/shared/api';
import { integrationApi } from '@/proprietary/shared/api/integration-api';

const DEFAULT_VALUES: GitlabAppForm = {
  name: '',
  baseUrl: GITLAB_DEFAULT_URL,
  applicationId: '',
  applicationSecret: '',
  groups: '',
};

const goTo = (target: { url: string }) => window.location.assign(target.url);

export const useConnectGitlabApp = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const redirectUri = useIntegrationCapabilities().data?.gitlabRedirectUri ?? '';

  const form = useForm<GitlabAppForm>({
    resolver: zodResolver(gitlabAppSchema) as never,
    defaultValues: DEFAULT_VALUES,
  });

  const startMutation = useMutation({
    mutationFn: (values: GitlabAppForm) => {
      const baseUrl = removeTrailingSlashes(values.baseUrl.trim());
      const groups = values.groups
        .split(',')
        .map((group) => group.trim())
        .filter(Boolean);

      return integrationApi.startGitlabApp({
        applicationId: values.applicationId.trim(),
        applicationSecret: values.applicationSecret.trim(),
        ...(values.name.trim() ? { name: values.name.trim() } : {}),
        ...(baseUrl && baseUrl !== GITLAB_DEFAULT_URL ? { baseUrl } : {}),
        ...(groups.length ? { groups } : {}),
      });
    },
    onSuccess: goTo,
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const reauthorizeMutation = useMutation({
    mutationFn: (connection: IntegrationConnection) => integrationApi.reauthorize(connection.id),
    onSuccess: goTo,
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const submit = form.handleSubmit(async (values) => {
    await startMutation.mutateAsync(values);
  });

  const baseUrl = form.watch('baseUrl');
  const groups = form
    .watch('groups')
    .split(',')
    .map((group) => group.trim())
    .filter(Boolean);

  const copyRedirectUri = async () => {
    try {
      await navigator.clipboard.writeText(redirectUri);
      setIsCopied(true);
      toast.success('Redirect URI copied');
    } catch {
      toast.error('Could not copy — select it and copy manually');
    }
  };

  return {
    form,
    /** What the preview says will be connected, from the form as typed. */
    preview: { host: hostOfUrl(baseUrl) ?? 'gitlab.com', groups },
    isOpen,
    open: () => {
      form.reset(DEFAULT_VALUES);
      setIsCopied(false);
      setIsOpen(true);
    },
    close: () => setIsOpen(false),
    submit,
    isSubmitting: startMutation.isPending || startMutation.isSuccess,
    redirectUri,
    isCopied,
    copyRedirectUri,
    reauthorize: (connection: IntegrationConnection) => reauthorizeMutation.mutate(connection),
    reauthorizingId: reauthorizeMutation.isPending ? reauthorizeMutation.variables?.id : null,
  };
};

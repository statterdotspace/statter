'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { statusPageAccessSchema } from '@/entities/status-page';
import type { StatusPage, StatusPageAccessForm } from '@/entities/status-page';
import { useStatusPage } from '../../shared/model/use-status-page';

const toFormValues = (statusPage: StatusPage): StatusPageAccessForm => ({
  visibility: statusPage.visibility,
  password: '',
  ipAllowlist: (statusPage.ipAllowlist ?? []).join('\n'),
  hasPassword: statusPage.hasPassword,
});

export const useStatusPageAccess = (statusPageId: string) => {
  const { statusPage, isLoading, update, isSaving } = useStatusPage(statusPageId);

  const form = useForm<StatusPageAccessForm>({
    resolver: zodResolver(statusPageAccessSchema) as never,
    values: statusPage ? toFormValues(statusPage) : undefined,
  });

  useEffect(() => {
    if (statusPage) form.reset(toFormValues(statusPage));
  }, [statusPage?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSubmit = form.handleSubmit(async (values) => {
    const allowlist = (values.ipAllowlist ?? '')
      .split('\n')
      .map((entry) => entry.trim())
      .filter(Boolean);

    try {
      await update({
        visibility: values.visibility,
        // An empty password field means "leave the existing one alone".
        ...(values.password ? { password: values.password } : {}),
        ipAllowlist: allowlist.length ? allowlist : null,
      });

      form.setValue('password', '');
      toast.success('Access settings saved');
    } catch {
      // Surfaced by the shared mutation's error toast.
    }
  });

  const clearPassword = async () => {
    try {
      await update({ password: null, visibility: 'public' });
      toast.success('Password removed');
    } catch {
      // Surfaced by the shared mutation's error toast.
    }
  };

  return { form, handleSubmit, clearPassword, isLoading, isSaving, statusPage };
};

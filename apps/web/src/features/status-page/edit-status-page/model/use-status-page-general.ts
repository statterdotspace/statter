'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { statusPageGeneralSchema } from '@/entities/status-page';
import type { StatusPage, StatusPageGeneralForm } from '@/entities/status-page';
import { useStatusPage } from '../../shared/model/use-status-page';

const toFormValues = (statusPage: StatusPage): StatusPageGeneralForm => ({
  name: statusPage.name,
  slug: statusPage.slug,
  headline: statusPage.headline ?? '',
  description: statusPage.description ?? '',
  supportUrl: statusPage.supportUrl ?? '',
  contactEmail: statusPage.contactEmail ?? '',
  timezone: statusPage.timezone,
  historyDays: statusPage.historyDays,
  showUptimePct: statusPage.showUptimePct,
  showLatencyChart: statusPage.showLatencyChart,
});

export const useStatusPageGeneral = (statusPageId: string) => {
  const { statusPage, isLoading, update, isSaving } = useStatusPage(statusPageId);

  const form = useForm<StatusPageGeneralForm>({
    resolver: zodResolver(statusPageGeneralSchema) as never,
    values: statusPage ? toFormValues(statusPage) : undefined,
  });

  // `values` keeps the form in sync with the query, but a manual reset is still
  // needed after the first load so dirty state starts clean.
  useEffect(() => {
    if (statusPage) form.reset(toFormValues(statusPage));
  }, [statusPage?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      await update({
        name: values.name,
        slug: values.slug,
        headline: values.headline || null,
        description: values.description || null,
        supportUrl: values.supportUrl || null,
        contactEmail: values.contactEmail || null,
        timezone: values.timezone,
        historyDays: values.historyDays,
        showUptimePct: values.showUptimePct,
        showLatencyChart: values.showLatencyChart,
      });
      toast.success('Settings saved');
    } catch {
      // Surfaced by the shared mutation's error toast.
    }
  });

  return { form, handleSubmit, isLoading, isSaving, statusPage };
};

'use client';

import { useStatusPageCapabilities, useStatusPageGeneral } from '@/features/status-page';
import { Button } from '@statter/ui/components/button';
import { Skeleton } from '@statter/ui/components/skeleton';
import { PageDetailsSection } from './general/page-details-section';
import { HistoryMetricsSection } from './general/history-metrics-section';
import { ContactSection } from './general/contact-section';

interface GeneralTabProps {
  statusPageId: string;
}

const GeneralTab = ({ statusPageId }: GeneralTabProps) => {
  const { form, handleSubmit, isLoading, isSaving } = useStatusPageGeneral(statusPageId);
  const { capabilities } = useStatusPageCapabilities();

  if (isLoading) return <Skeleton className="h-96 w-full rounded-xl" />;

  return (
    <form className="flex max-w-3xl mx-auto flex-col gap-4" onSubmit={handleSubmit}>
      <PageDetailsSection form={form} />

      <HistoryMetricsSection form={form} capabilities={capabilities} />

      <ContactSection form={form} />

      <div>
        <Button size="lg" type="submit" disabled={isSaving}>
          {isSaving ? 'Saving...' : 'Save settings'}
        </Button>
      </div>
    </form>
  );
};

export { GeneralTab };

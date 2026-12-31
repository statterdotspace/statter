'use client';

import { useStatusPageCapabilities, useStatusPageGeneral } from '@/features/status-page';
import { Button } from '@statter/ui/components/button';
import { SettingsFooter, SettingsSkeleton } from '@/shared/ui/settings-layout';
import { PageDetailsSection } from './general/page-details-section';
import { HistoryMetricsSection } from './general/history-metrics-section';
import { ContactSection } from './general/contact-section';

interface GeneralTabProps {
  statusPageId: string;
}

const GeneralTab = ({ statusPageId }: GeneralTabProps) => {
  const { form, handleSubmit, isLoading, isSaving } = useStatusPageGeneral(statusPageId);
  const { capabilities } = useStatusPageCapabilities();

  if (isLoading) return <SettingsSkeleton className="max-w-3xl" sections={[4, 4, 2]} />;

  return (
    <form className="flex max-w-3xl flex-col gap-8" onSubmit={handleSubmit}>
      <PageDetailsSection form={form} />

      <HistoryMetricsSection form={form} capabilities={capabilities} />

      <ContactSection form={form} />

      <SettingsFooter>
        <Button size="lg" type="submit" disabled={isSaving}>
          {isSaving ? 'Saving...' : 'Save settings'}
        </Button>
      </SettingsFooter>
    </form>
  );
};

export { GeneralTab };

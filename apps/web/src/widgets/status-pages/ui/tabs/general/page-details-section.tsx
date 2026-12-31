'use client';

import { useStatusPageGeneral } from '@/features/status-page';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-layout';
import { Input } from '@statter/ui/components/input';
import { Textarea } from '@statter/ui/components/textarea';

interface PageDetailsSectionProps {
  form: ReturnType<typeof useStatusPageGeneral>['form'];
}

const PageDetailsSection = ({ form }: PageDetailsSectionProps) => {
  const { errors } = form.formState;
  return (
    <SettingsSection title="Page details" description="How the page introduces itself to visitors.">
      <SettingsRow label="Name" htmlFor="general-name" error={errors.name?.message}>
        <Input id="general-name" {...form.register('name')} />
      </SettingsRow>

      <SettingsRow
        label="Address"
        htmlFor="general-slug"
        description="Changing this breaks existing links to /status/<address>."
        error={errors.slug?.message}
      >
        <Input id="general-slug" {...form.register('slug')} />
      </SettingsRow>

      <SettingsRow label="Headline" htmlFor="general-headline">
        <Input id="general-headline" {...form.register('headline')} />
      </SettingsRow>

      <SettingsRow label="Description" htmlFor="general-description" layout="stacked">
        <Textarea id="general-description" className="min-h-20" {...form.register('description')} />
      </SettingsRow>
    </SettingsSection>
  );
};

export { PageDetailsSection };

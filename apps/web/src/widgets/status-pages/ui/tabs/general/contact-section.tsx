'use client';

import { useStatusPageGeneral } from '@/features/status-page';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-layout';
import { Input } from '@statter/ui/components/input';

interface ContactSectionProps {
  form: ReturnType<typeof useStatusPageGeneral>['form'];
}

const ContactSection = ({ form }: ContactSectionProps) => {
  const { errors } = form.formState;
  return (
    <SettingsSection title="Contact" description="Where visitors go when they need a human.">
      <SettingsRow label="Support URL" htmlFor="general-support" error={errors.supportUrl?.message}>
        <Input
          id="general-support"
          placeholder="https://example.com/support"
          {...form.register('supportUrl')}
        />
      </SettingsRow>

      <SettingsRow
        label="Contact email"
        htmlFor="general-email"
        error={errors.contactEmail?.message}
      >
        <Input
          id="general-email"
          placeholder="status@example.com"
          {...form.register('contactEmail')}
        />
      </SettingsRow>
    </SettingsSection>
  );
};

export { ContactSection };

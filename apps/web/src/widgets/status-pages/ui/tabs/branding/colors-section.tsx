'use client';

import { PlanGate, upgradeHint, useStatusPageBranding } from '@/features/status-page';
import { SettingsSection } from '@/shared/ui/settings-layout';
import { ColorField } from './color-field';

interface ColorsSectionProps {
  form: ReturnType<typeof useStatusPageBranding>['form'];
  capabilities: ReturnType<typeof useStatusPageBranding>['capabilities'];
}

const ColorsSection = ({ form, capabilities }: ColorsSectionProps) => {
  const canColor = capabilities?.customColors ?? false;
  return (
    <PlanGate
      plan={upgradeHint(capabilities, 'customColors')}
      title="Custom colours"
      description="Personalize links, headers and operational states with your brand colours."
    >
      <SettingsSection
        title="Colours"
        description="Used for links, the header and the healthy state."
      >
        <ColorField
          id="branding-brand-color"
          label="Brand colour"
          value={canColor ? (form.watch('brandColor') ?? '') : '#4F46E5'}
          disabled={!canColor}
          onChange={(value) => form.setValue('brandColor', value, { shouldDirty: true })}
        />
        <ColorField
          id="branding-accent-color"
          label="Operational colour"
          value={canColor ? (form.watch('accentColor') ?? '') : '#10B981'}
          disabled={!canColor}
          onChange={(value) => form.setValue('accentColor', value, { shouldDirty: true })}
        />
      </SettingsSection>
    </PlanGate>
  );
};

export { ColorsSection };

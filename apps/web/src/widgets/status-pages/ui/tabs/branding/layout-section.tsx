'use client';

import type { StatusPageLayout } from '@/entities/status-page';
import { LAYOUT_DESCRIPTION, LAYOUT_LABEL } from '@/entities/status-page';
import { PlanGate, upgradeHint, useStatusPageBranding } from '@/features/status-page';
import { SettingsChoice, SettingsSection } from '@/shared/ui/settings-layout';

interface LayoutSectionProps {
  form: ReturnType<typeof useStatusPageBranding>['form'];
  capabilities: ReturnType<typeof useStatusPageBranding>['capabilities'];
}

const LayoutSection = ({ form, capabilities }: LayoutSectionProps) => {
  const canLayout = capabilities?.layoutPresets ?? false;
  const LAYOUTS: StatusPageLayout[] = ['simple', 'cards', 'compact'];
  return (
    <PlanGate
      plan={upgradeHint(capabilities, 'layoutPresets')}
      title="Page style"
      description="Choose a layout that fits how you present your services."
    >
      <SettingsSection
        title="Page style"
        description="How components are laid out on the public page."
      >
        {LAYOUTS.map((layout) => (
          <SettingsChoice
            key={layout}
            label={LAYOUT_LABEL[layout]}
            description={LAYOUT_DESCRIPTION[layout]}
            selected={form.watch('layout') === layout}
            disabled={!canLayout}
            onSelect={() => form.setValue('layout', layout, { shouldDirty: true })}
          />
        ))}
      </SettingsSection>
    </PlanGate>
  );
};

export { LayoutSection };

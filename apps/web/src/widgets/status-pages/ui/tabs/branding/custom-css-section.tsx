'use client';

import { PlanGate, upgradeHint, useStatusPageBranding } from '@/features/status-page';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-layout';
import { Switch } from '@statter/ui/components/switch';
import { Textarea } from '@statter/ui/components/textarea';

interface CustomCssSectionProps {
  form: ReturnType<typeof useStatusPageBranding>['form'];
  capabilities: ReturnType<typeof useStatusPageBranding>['capabilities'];
}

const CustomCssSection = ({ form, capabilities }: CustomCssSectionProps) => {
  const canCss = capabilities?.customCss ?? false;
  const canHideBranding = capabilities?.hideBranding ?? false;
  return (
    <PlanGate
      plan={upgradeHint(capabilities, 'customCss') ?? upgradeHint(capabilities, 'hideBranding')}
      title="Custom CSS and branding"
      description="Fine-tune your status page with custom styles and remove the Powered by Statter footer."
    >
      <SettingsSection title="Custom CSS" description="Styles and footer of the public page.">
        <SettingsRow
          label="Stylesheet"
          htmlFor="branding-custom-css"
          description="Appended to the public page. Rules that can run script are stripped on save."
          layout="stacked"
        >
          <Textarea
            id="branding-custom-css"
            className="min-h-40 font-mono text-xs"
            placeholder=".status-header { letter-spacing: -0.02em; }"
            disabled={!canCss}
            {...form.register('customCss')}
          />
        </SettingsRow>

        <SettingsRow
          label="Remove Statter branding"
          description='Hides the "Powered by Statter" footer.'
          align="end"
          asLabel
        >
          <Switch
            checked={form.watch('hideBranding')}
            onCheckedChange={(checked) =>
              form.setValue('hideBranding', checked, { shouldDirty: true })
            }
            disabled={!canHideBranding}
          />
        </SettingsRow>
      </SettingsSection>
    </PlanGate>
  );
};

export { CustomCssSection };

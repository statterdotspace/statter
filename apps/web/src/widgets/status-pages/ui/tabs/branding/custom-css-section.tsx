'use client';

import { PlanGate, upgradeHint, useStatusPageBranding } from '@/features/status-page';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@statter/ui/components/card';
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
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">Custom CSS</CardTitle>
          <CardDescription>
            Appended to the public page. Rules that can run script are stripped on save.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Textarea
            className="min-h-40 font-mono text-xs"
            placeholder=".status-header { letter-spacing: -0.02em; }"
            disabled={!canCss}
            {...form.register('customCss')}
          />

          <label className="flex items-center justify-between gap-3 text-sm">
            <span className="flex flex-col">
              <span className="flex items-center gap-2">Remove Statter branding</span>
              <span className="text-muted-foreground text-xs">
                Hides the &quot;Powered by Statter&quot; footer.
              </span>
            </span>
            <Switch
              checked={form.watch('hideBranding')}
              onCheckedChange={(checked) =>
                form.setValue('hideBranding', checked, { shouldDirty: true })
              }
              disabled={!canHideBranding}
            />
          </label>
        </CardContent>
      </Card>
    </PlanGate>
  );
};

export { CustomCssSection };

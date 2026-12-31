'use client';

import { PlanGate, upgradeHint, useStatusPageBranding } from '@/features/status-page';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-layout';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@statter/ui/components/select';
import { Switch } from '@statter/ui/components/switch';
import { Controller } from 'react-hook-form';

interface ThemeSectionProps {
  form: ReturnType<typeof useStatusPageBranding>['form'];
  capabilities: ReturnType<typeof useStatusPageBranding>['capabilities'];
}

const ThemeSection = ({ form, capabilities }: ThemeSectionProps) => {
  const canToggleTheme = capabilities?.themeToggle ?? false;
  return (
    <SettingsSection title="Theme" description="What visitors see, and whether they can change it.">
      <SettingsRow label="Default theme" htmlFor="branding-theme">
        <Controller
          control={form.control}
          name="defaultTheme"
          render={({ field }) => (
            <Select
              items={{
                system: "Follow the visitor's system setting",
                light: 'Light',
                dark: 'Dark',
              }}
              value={field.value}
              onValueChange={(value) => {
                if (value !== null) field.onChange(value);
              }}
            >
              <SelectTrigger
                id="branding-theme"
                ref={field.ref}
                onBlur={field.onBlur}
                className="w-full"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="system">Follow the visitor&apos;s system setting</SelectItem>
                  <SelectItem value="light">Light</SelectItem>
                  <SelectItem value="dark">Dark</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          )}
        />
      </SettingsRow>

      <PlanGate
        variant="inline"
        className="pr-3"
        plan={upgradeHint(capabilities, 'themeToggle')}
        title="Theme toggle"
        description="Let visitors switch between light and dark themes."
      >
        <SettingsRow
          label="Show the theme toggle"
          description="Lets visitors switch between light and dark themselves."
          align="end"
          asLabel
        >
          <Switch
            checked={form.watch('themeToggleEnabled')}
            onCheckedChange={(checked) =>
              form.setValue('themeToggleEnabled', checked, { shouldDirty: true })
            }
            disabled={!canToggleTheme}
          />
        </SettingsRow>
      </PlanGate>
    </SettingsSection>
  );
};

export { ThemeSection };

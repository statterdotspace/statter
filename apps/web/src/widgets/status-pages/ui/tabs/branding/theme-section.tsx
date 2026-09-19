'use client';

import { PlanGate, upgradeHint, useStatusPageBranding } from '@/features/status-page';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@statter/ui/components/card';
import { Label } from '@statter/ui/components/label';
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
    <Card>
      <CardHeader>
        <CardTitle>Theme</CardTitle>
        <CardDescription>What visitors see, and whether they can change it.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <Label htmlFor="branding-theme">Default theme</Label>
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
        </div>

        <PlanGate
          plan={upgradeHint(capabilities, 'themeToggle')}
          title="Theme toggle"
          description="Let visitors switch between light and dark themes."
        >
          <label className="flex items-center justify-between gap-3 text-sm">
            <span className="flex flex-col">
              <span className="flex items-center gap-2">Show the theme toggle</span>
              <span className="text-muted-foreground text-xs">
                Lets visitors switch between light and dark themselves.
              </span>
            </span>
            <Switch
              checked={form.watch('themeToggleEnabled')}
              onCheckedChange={(checked) =>
                form.setValue('themeToggleEnabled', checked, { shouldDirty: true })
              }
              disabled={!canToggleTheme}
            />
          </label>
        </PlanGate>
      </CardContent>
    </Card>
  );
};

export { ThemeSection };

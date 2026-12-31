'use client';

import { useInstanceConfig } from '@/entities/instance';
import { PlanGate, upgradeHint, useStatusPageBranding } from '@/features/status-page';
import { Button } from '@statter/ui/components/button';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-layout';
import { Input } from '@statter/ui/components/input';
import { Upload } from 'lucide-react';
import { useRef } from 'react';

interface AssetsSectionProps {
  form: ReturnType<typeof useStatusPageBranding>['form'];
  capabilities: ReturnType<typeof useStatusPageBranding>['capabilities'];
  uploadAsset: ReturnType<typeof useStatusPageBranding>['uploadAsset'];
}

const AssetsSection = ({ form, capabilities, uploadAsset }: AssetsSectionProps) => {
  const { uploadsEnabled } = useInstanceConfig();
  const canBrand = capabilities?.customLogo ?? false;
  const logoInputRef = useRef<HTMLInputElement>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);
  return (
    <PlanGate
      plan={upgradeHint(capabilities, 'customLogo')}
      title="Logo and favicon"
      description="Make your status page your own with a custom logo and favicon."
    >
      <SettingsSection
        title="Logo and favicon"
        description="Replace Statter's marks with your own."
      >
        <SettingsRow label="Logo URL" htmlFor="branding-logo">
          <div className="flex gap-2">
            <Input
              id="branding-logo"
              placeholder="https://…"
              disabled={!canBrand}
              {...form.register('logoUrl')}
            />
            {uploadsEnabled ? (
              <Button
                type="button"
                variant="outline"
                className="gap-2"
                disabled={!canBrand}
                onClick={() => logoInputRef.current?.click()}
              >
                <Upload className="size-4" />
                Upload
              </Button>
            ) : null}
          </div>
          <input
            ref={logoInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void uploadAsset(file, 'logo');
              event.target.value = '';
            }}
          />
        </SettingsRow>

        <SettingsRow label="Favicon URL" htmlFor="branding-favicon">
          <div className="flex gap-2">
            <Input
              id="branding-favicon"
              placeholder="https://…"
              disabled={!canBrand}
              {...form.register('faviconUrl')}
            />
            {uploadsEnabled ? (
              <Button
                type="button"
                variant="outline"
                className="gap-2"
                disabled={!canBrand}
                onClick={() => faviconInputRef.current?.click()}
              >
                <Upload className="size-4" />
                Upload
              </Button>
            ) : null}
          </div>
          <input
            ref={faviconInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void uploadAsset(file, 'favicon');
              event.target.value = '';
            }}
          />
        </SettingsRow>
      </SettingsSection>
    </PlanGate>
  );
};

export { AssetsSection };

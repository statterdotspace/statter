'use client';

import { useInstanceConfig } from '@/entities/instance';
import { PlanGate, upgradeHint, useStatusPageBranding } from '@/features/status-page';
import { Button } from '@statter/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@statter/ui/components/card';
import { Input } from '@statter/ui/components/input';
import { Label } from '@statter/ui/components/label';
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
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">Logo and favicon</CardTitle>
          <CardDescription>Replace Statter&apos;s marks with your own.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <Label htmlFor="branding-logo">Logo URL</Label>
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
          </div>

          <div className="flex flex-col gap-1">
            <Label htmlFor="branding-favicon">Favicon URL</Label>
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
          </div>
        </CardContent>
      </Card>
    </PlanGate>
  );
};

export { AssetsSection };

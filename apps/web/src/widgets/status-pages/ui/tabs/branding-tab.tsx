'use client';

import { useStatusPageBranding } from '@/features/status-page';
import { Button } from '@statter/ui/components/button';
import { SettingsFooter, SettingsSkeleton } from '@/shared/ui/settings-layout';
import { LayoutSection } from './branding/layout-section';
import { ThemeSection } from './branding/theme-section';
import { AssetsSection } from './branding/assets-section';
import { ColorsSection } from './branding/colors-section';
import { CustomCssSection } from './branding/custom-css-section';

interface BrandingTabProps {
  statusPageId: string;
}

const BrandingTab = ({ statusPageId }: BrandingTabProps) => {
  const { form, handleSubmit, isLoading, isSaving, capabilities, uploadAsset } =
    useStatusPageBranding(statusPageId);

  if (isLoading) return <SettingsSkeleton className="max-w-3xl" sections={[3, 2, 2, 2]} />;

  return (
    <form className="flex max-w-3xl flex-col gap-8" onSubmit={handleSubmit}>
      <LayoutSection form={form} capabilities={capabilities} />
      <ThemeSection form={form} capabilities={capabilities} />
      <AssetsSection form={form} capabilities={capabilities} uploadAsset={uploadAsset} />
      <ColorsSection form={form} capabilities={capabilities} />
      <CustomCssSection form={form} capabilities={capabilities} />
      <SettingsFooter>
        <Button type="submit" disabled={isSaving}>
          {isSaving ? 'Saving...' : 'Save branding'}
        </Button>
      </SettingsFooter>
    </form>
  );
};

export { BrandingTab };

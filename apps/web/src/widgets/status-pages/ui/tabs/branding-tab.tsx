'use client';

import { useStatusPageBranding } from '@/features/status-page';
import { Button } from '@statter/ui/components/button';
import { Skeleton } from '@statter/ui/components/skeleton';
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

  if (isLoading) return <Skeleton className="h-96 w-full rounded-xl" />;

  return (
    <form className="flex max-w-3xl mx-auto flex-col gap-4" onSubmit={handleSubmit}>
      <LayoutSection form={form} capabilities={capabilities} />
      <ThemeSection form={form} capabilities={capabilities} />
      <AssetsSection form={form} capabilities={capabilities} uploadAsset={uploadAsset} />
      <ColorsSection form={form} capabilities={capabilities} />
      <CustomCssSection form={form} capabilities={capabilities} />
      <div>
        <Button type="submit" disabled={isSaving}>
          {isSaving ? 'Saving...' : 'Save branding'}
        </Button>
      </div>
    </form>
  );
};

export { BrandingTab };

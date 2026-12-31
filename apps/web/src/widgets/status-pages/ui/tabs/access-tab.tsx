'use client';

import { useStatusPageAccess, useStatusPageCapabilities } from '@/features/status-page';
import { Button } from '@statter/ui/components/button';
import { SettingsFooter, SettingsSkeleton } from '@/shared/ui/settings-layout';
import { VisibilitySection } from './access/visibility-section';
import { PasswordSection } from './access/password-section';
import { AllowedNetworksSection } from './access/allowed-networks-section';

interface AccessTabProps {
  statusPageId: string;
}

const AccessTab = ({ statusPageId }: AccessTabProps) => {
  const { form, handleSubmit, clearPassword, isLoading, isSaving, statusPage } =
    useStatusPageAccess(statusPageId);
  const { capabilities } = useStatusPageCapabilities();

  if (isLoading) return <SettingsSkeleton className="max-w-3xl" sections={[3]} />;

  const visibility = form.watch('visibility');

  return (
    <form className="flex max-w-3xl flex-col gap-8" onSubmit={handleSubmit}>
      <VisibilitySection form={form} capabilities={capabilities} />

      {visibility === 'password' && (
        <PasswordSection form={form} statusPage={statusPage} clearPassword={clearPassword} />
      )}

      {visibility === 'ip_restricted' && <AllowedNetworksSection form={form} />}

      <SettingsFooter>
        <Button type="submit" disabled={isSaving}>
          {isSaving ? 'Saving...' : 'Save access settings'}
        </Button>
      </SettingsFooter>
    </form>
  );
};

export { AccessTab };

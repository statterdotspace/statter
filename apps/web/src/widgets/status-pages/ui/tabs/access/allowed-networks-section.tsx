'use client';

import { useStatusPageAccess } from '@/features/status-page';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-layout';
import { Textarea } from '@statter/ui/components/textarea';

interface AllowedNetworksSectionProps {
  form: ReturnType<typeof useStatusPageAccess>['form'];
}

const AllowedNetworksSection = ({ form }: AllowedNetworksSectionProps) => {
  const { errors } = form.formState;
  return (
    <SettingsSection
      title="Allowed networks"
      description="Only requests from these addresses can load the page."
    >
      <SettingsRow
        label="Addresses and ranges"
        htmlFor="access-ip-allowlist"
        description="One address or CIDR range per line, for example 203.0.113.7 or 203.0.113.0/24."
        layout="stacked"
        error={errors.ipAllowlist?.message}
      >
        <Textarea
          id="access-ip-allowlist"
          className="min-h-32 font-mono text-xs"
          placeholder={'203.0.113.0/24\n2001:db8::/32'}
          {...form.register('ipAllowlist')}
        />
      </SettingsRow>
    </SettingsSection>
  );
};

export { AllowedNetworksSection };

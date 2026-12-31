'use client';

import { useCustomDomain } from '@/features/status-page';
import { SettingsSection } from '@/shared/ui/settings-layout';
import { DnsRow } from './dns-row';

interface DnsRecordsSectionProps {
  instructions: NonNullable<ReturnType<typeof useCustomDomain>['instructions']>;
}

const DnsRecordsSection = ({ instructions }: DnsRecordsSectionProps) => {
  return (
    <SettingsSection
      title="DNS records"
      description="Add both records at your DNS provider. The TXT record can be removed once the domain is verified."
    >
      {instructions.map((instruction) => (
        <DnsRow key={instruction.type} instruction={instruction} />
      ))}
    </SettingsSection>
  );
};

export { DnsRecordsSection };

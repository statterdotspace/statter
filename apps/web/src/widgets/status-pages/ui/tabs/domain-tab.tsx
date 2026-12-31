'use client';

import { useCustomDomain, useStatusPageCapabilities } from '@/features/status-page';
import { SettingsSkeleton } from '@/shared/ui/settings-layout';
import { CustomDomainSection } from './domain/custom-domain-section';
import { DnsRecordsSection } from './domain/dns-records-section';

interface DomainTabProps {
  statusPageId: string;
}

const DomainTab = ({ statusPageId }: DomainTabProps) => {
  const domain = useCustomDomain(statusPageId);
  const { capabilities } = useStatusPageCapabilities();

  if (domain.isLoading) return <SettingsSkeleton className="max-w-3xl" sections={[2, 2]} />;

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <CustomDomainSection domain={domain} capabilities={capabilities} />

      {!!domain.instructions?.length && <DnsRecordsSection instructions={domain.instructions} />}
    </div>
  );
};

export { DomainTab };

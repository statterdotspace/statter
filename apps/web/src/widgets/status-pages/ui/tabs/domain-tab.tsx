'use client';

import { useCustomDomain, useStatusPageCapabilities } from '@/features/status-page';
import { Skeleton } from '@statter/ui/components/skeleton';
import { CustomDomainSection } from './domain/custom-domain-section';
import { DnsRecordsSection } from './domain/dns-records-section';

interface DomainTabProps {
  statusPageId: string;
}

const DomainTab = ({ statusPageId }: DomainTabProps) => {
  const domain = useCustomDomain(statusPageId);
  const { capabilities } = useStatusPageCapabilities();

  if (domain.isLoading) return <Skeleton className="h-72 w-full rounded-xl" />;

  return (
    <div className="flex max-w-3xl mx-auto flex-col gap-4">
      <CustomDomainSection domain={domain} capabilities={capabilities} />

      {!!domain.instructions?.length && <DnsRecordsSection instructions={domain.instructions} />}
    </div>
  );
};

export { DomainTab };

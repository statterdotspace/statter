'use client';

import { useCustomDomain } from '@/features/status-page';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@statter/ui/components/card';
import { DnsRow } from './dns-row';

interface DnsRecordsSectionProps {
  instructions: NonNullable<ReturnType<typeof useCustomDomain>['instructions']>;
}

const DnsRecordsSection = ({ instructions }: DnsRecordsSectionProps) => {
  return (
    <Card>
      <CardHeader>
        <CardTitle>DNS records</CardTitle>
        <CardDescription>
          Add both records at your DNS provider. The TXT record can be removed once the domain is
          verified.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {instructions.map((instruction) => (
          <DnsRow key={instruction.type} instruction={instruction} />
        ))}
      </CardContent>
    </Card>
  );
};

export { DnsRecordsSection };

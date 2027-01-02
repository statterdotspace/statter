'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ScrollText } from 'lucide-react';
import { buttonVariants } from '@statter/ui/components/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@statter/ui/components/empty';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';

const AuditLogLockedState = () => {
  const params = useParams<{ workspaceSlug: string }>();

  return (
    <Empty className="md:mt-20">
      <EmptyHeader>
        <EmptyMedia>
          <EmptyIllustration icon={ScrollText} />
        </EmptyMedia>
        <EmptyTitle>Audit log is an Enterprise feature</EmptyTitle>
        <EmptyDescription>
          Upgrade to Enterprise to see who changed what in this workspace — logins, membership,
          monitors, API keys and more — with a full year of history and CSV/JSON export.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Link href={`/${params.workspaceSlug}/billing`} className={buttonVariants({ size: 'lg' })}>
          View plans
        </Link>
      </EmptyContent>
    </Empty>
  );
};

export { AuditLogLockedState };

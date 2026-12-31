'use client';

import { DOCS } from '@/shared/config';
import {
  DocLink,
  PageContainer,
  PageContent,
  PageDescription,
  PageHeader,
  PageTitle,
} from '@/shared/ui/page-wrapper';
import { StatusPagesList } from '@/widgets/status-pages';

interface StatusPageClientProps {
  workspaceSlug: string;
}

const StatusPageClient = ({ workspaceSlug }: StatusPageClientProps) => {
  return (
    <PageContainer>
      <PageHeader>
        <PageTitle>Status pages</PageTitle>
      </PageHeader>
      <PageContent className="flex flex-col gap-3">
        <PageDescription className="text-xs text-muted-foreground">
          Public pages that tell your users what is up, what is down and what you are doing about it
          — built from the monitors and incidents you already have, and served on{' '}
          <DocLink href={DOCS.STATUS_PAGES}>a domain of your own</DocLink>.
        </PageDescription>

        <StatusPagesList workspaceSlug={workspaceSlug} />
      </PageContent>
    </PageContainer>
  );
};

export { StatusPageClient };

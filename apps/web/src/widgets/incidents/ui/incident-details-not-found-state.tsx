import Link from 'next/link';
import { SearchX } from 'lucide-react';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';
import { PageContainer, PageContent, PageHeader } from '@/shared/ui/page-wrapper';
import { Button } from '@statter/ui/components/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@statter/ui/components/empty';
import { IncidentDetailsPageHeader } from './incident-details-page-header';

interface IncidentDetailsNotFoundStateProps {
  workspaceSlug: string;
}

const IncidentDetailsNotFoundState = ({ workspaceSlug }: IncidentDetailsNotFoundStateProps) => {
  return (
    <PageContainer>
      <PageHeader>
        <IncidentDetailsPageHeader workspaceSlug={workspaceSlug} />
      </PageHeader>
      <PageContent className="py-6">
        <Empty className="py-16">
          <EmptyHeader>
            <EmptyMedia>
              <EmptyIllustration icon={SearchX} />
            </EmptyMedia>
            <EmptyTitle>Incident not found</EmptyTitle>
            <EmptyDescription>
              It may have been removed, or the link is out of date.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href={`/${workspaceSlug}/incidents`} />}
            >
              Back to incidents
            </Button>
          </EmptyContent>
        </Empty>
      </PageContent>
    </PageContainer>
  );
};

export { IncidentDetailsNotFoundState };

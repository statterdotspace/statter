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
import { MonitorDetailsPageHeader } from './monitor-details-page-header';

interface MonitorDetailsNotFoundStateProps {
  workspaceSlug: string;
}

const MonitorDetailsNotFoundState = ({ workspaceSlug }: MonitorDetailsNotFoundStateProps) => {
  return (
    <PageContainer>
      <PageHeader>
        <MonitorDetailsPageHeader workspaceSlug={workspaceSlug} />
      </PageHeader>
      <PageContent className="py-6">
        <Empty className="py-16">
          <EmptyHeader>
            <EmptyMedia>
              <EmptyIllustration icon={SearchX} />
            </EmptyMedia>
            <EmptyTitle>Monitor not found</EmptyTitle>
            <EmptyDescription>
              It may have been removed, or the link is out of date.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href={`/${workspaceSlug}/monitors`} />}
            >
              Back to monitors
            </Button>
          </EmptyContent>
        </Empty>
      </PageContent>
    </PageContainer>
  );
};

export { MonitorDetailsNotFoundState };

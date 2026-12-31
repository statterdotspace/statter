import { PageContainer, PageContent } from '@/shared/ui/page-wrapper';
import { SubscribersTab } from '@/widgets/status-pages';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Status page · Subscribers',
};

interface SectionPageProps {
  params: Promise<{ statusPageId: string }>;
}

export default async function SubscribersSectionPage({ params }: SectionPageProps) {
  const { statusPageId } = await params;

  return (
    <PageContainer>
      <PageContent className="py-6">
        <SubscribersTab statusPageId={statusPageId} />
      </PageContent>
    </PageContainer>
  );
}

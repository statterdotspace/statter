import { PageContainer, PageContent } from '@/shared/ui/page-wrapper';
import { SubscribersTab } from '@/widgets/status-pages';

interface SectionPageProps {
  params: Promise<{ statusPageId: string }>;
}

export default async function SubscribersSectionPage({ params }: SectionPageProps) {
  const { statusPageId } = await params;

  return (
    <PageContainer>
      <PageContent>
        <SubscribersTab statusPageId={statusPageId} />
      </PageContent>
    </PageContainer>
  );
}

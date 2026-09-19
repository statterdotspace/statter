import { PageContainer, PageContent } from '@/shared/ui/page-wrapper';
import { DomainTab } from '@/widgets/status-pages';

interface SectionPageProps {
  params: Promise<{ statusPageId: string }>;
}

export default async function DomainSectionPage({ params }: SectionPageProps) {
  const { statusPageId } = await params;

  return (
    <PageContainer>
      <PageContent>
        <DomainTab statusPageId={statusPageId} />
      </PageContent>
    </PageContainer>
  );
}

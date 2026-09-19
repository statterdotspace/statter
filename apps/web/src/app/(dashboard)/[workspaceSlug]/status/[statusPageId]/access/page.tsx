import { PageContainer, PageContent } from '@/shared/ui/page-wrapper';
import { AccessTab } from '@/widgets/status-pages';

interface SectionPageProps {
  params: Promise<{ statusPageId: string }>;
}

export default async function AccessSectionPage({ params }: SectionPageProps) {
  const { statusPageId } = await params;

  return (
    <PageContainer>
      <PageContent>
        <AccessTab statusPageId={statusPageId} />
      </PageContent>
    </PageContainer>
  );
}

import { PageContainer, PageContent } from '@/shared/ui/page-wrapper';
import { GeneralTab } from '@/widgets/status-pages';

interface SectionPageProps {
  params: Promise<{ statusPageId: string }>;
}

export default async function GeneralSectionPage({ params }: SectionPageProps) {
  const { statusPageId } = await params;

  return (
    <PageContainer>
      <PageContent>
        <GeneralTab statusPageId={statusPageId} />
      </PageContent>
    </PageContainer>
  );
}

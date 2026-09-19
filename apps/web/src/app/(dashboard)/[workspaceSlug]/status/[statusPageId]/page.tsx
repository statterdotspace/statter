import { PageContainer, PageContent } from '@/shared/ui/page-wrapper';
import { ComponentsTab } from '@/widgets/status-pages';

interface SectionPageProps {
  params: Promise<{ statusPageId: string }>;
}

export default async function ComponentsSectionPage({ params }: SectionPageProps) {
  const { statusPageId } = await params;

  return (
    <PageContainer>
      <PageContent>
        <ComponentsTab statusPageId={statusPageId} />
      </PageContent>
    </PageContainer>
  );
}

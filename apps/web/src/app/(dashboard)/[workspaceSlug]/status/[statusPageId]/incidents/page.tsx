import { PageContainer, PageContent } from '@/shared/ui/page-wrapper';
import { IncidentsTab } from '@/widgets/status-pages';

interface SectionPageProps {
  params: Promise<{ statusPageId: string }>;
}

export default async function IncidentsSectionPage({ params }: SectionPageProps) {
  const { statusPageId } = await params;

  return (
    <PageContainer>
      <PageContent>
        <IncidentsTab statusPageId={statusPageId} />
      </PageContent>
    </PageContainer>
  );
}

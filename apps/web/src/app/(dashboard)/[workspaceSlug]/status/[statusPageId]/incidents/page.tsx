import { PageContainer, PageContent } from '@/shared/ui/page-wrapper';
import { IncidentsTab } from '@/widgets/status-pages';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Status page · Incidents',
};

interface SectionPageProps {
  params: Promise<{ statusPageId: string }>;
}

export default async function IncidentsSectionPage({ params }: SectionPageProps) {
  const { statusPageId } = await params;

  return (
    <PageContainer>
      <PageContent className="py-6">
        <IncidentsTab statusPageId={statusPageId} />
      </PageContent>
    </PageContainer>
  );
}

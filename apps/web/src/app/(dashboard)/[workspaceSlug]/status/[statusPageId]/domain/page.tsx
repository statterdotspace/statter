import { PageContainer, PageContent } from '@/shared/ui/page-wrapper';
import { DomainTab } from '@/widgets/status-pages';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Status page · Domain',
};

interface SectionPageProps {
  params: Promise<{ statusPageId: string }>;
}

export default async function DomainSectionPage({ params }: SectionPageProps) {
  const { statusPageId } = await params;

  return (
    <PageContainer>
      <PageContent className="py-6">
        <DomainTab statusPageId={statusPageId} />
      </PageContent>
    </PageContainer>
  );
}

import { PageContainer, PageContent } from '@/shared/ui/page-wrapper';
import { ComponentsTab } from '@/widgets/status-pages';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Status page · Components',
};

interface SectionPageProps {
  params: Promise<{ statusPageId: string }>;
}

export default async function ComponentsSectionPage({ params }: SectionPageProps) {
  const { statusPageId } = await params;

  return (
    <PageContainer>
      <PageContent className="py-6">
        <ComponentsTab statusPageId={statusPageId} />
      </PageContent>
    </PageContainer>
  );
}

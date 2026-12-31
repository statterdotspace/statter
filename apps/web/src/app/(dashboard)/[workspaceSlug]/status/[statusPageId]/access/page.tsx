import { PageContainer, PageContent } from '@/shared/ui/page-wrapper';
import { AccessTab } from '@/widgets/status-pages';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Status page · Access',
};

interface SectionPageProps {
  params: Promise<{ statusPageId: string }>;
}

export default async function AccessSectionPage({ params }: SectionPageProps) {
  const { statusPageId } = await params;

  return (
    <PageContainer>
      <PageContent className="py-6">
        <AccessTab statusPageId={statusPageId} />
      </PageContent>
    </PageContainer>
  );
}

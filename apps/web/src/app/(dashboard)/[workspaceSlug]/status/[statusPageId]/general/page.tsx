import { PageContainer, PageContent } from '@/shared/ui/page-wrapper';
import { GeneralTab } from '@/widgets/status-pages';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Status page · General',
};

interface SectionPageProps {
  params: Promise<{ statusPageId: string }>;
}

export default async function GeneralSectionPage({ params }: SectionPageProps) {
  const { statusPageId } = await params;

  return (
    <PageContainer>
      <PageContent className="py-6">
        <GeneralTab statusPageId={statusPageId} />
      </PageContent>
    </PageContainer>
  );
}

import { PageContainer, PageContent } from '@/shared/ui/page-wrapper';
import { BrandingTab } from '@/widgets/status-pages';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Status page · Branding',
};

interface SectionPageProps {
  params: Promise<{ statusPageId: string }>;
}

export default async function BrandingSectionPage({ params }: SectionPageProps) {
  const { statusPageId } = await params;

  return (
    <PageContainer>
      <PageContent className="py-6">
        <BrandingTab statusPageId={statusPageId} />
      </PageContent>
    </PageContainer>
  );
}

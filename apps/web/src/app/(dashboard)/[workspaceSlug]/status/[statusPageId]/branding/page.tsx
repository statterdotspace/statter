import { PageContainer, PageContent } from '@/shared/ui/page-wrapper';
import { BrandingTab } from '@/widgets/status-pages';

interface SectionPageProps {
  params: Promise<{ statusPageId: string }>;
}

export default async function BrandingSectionPage({ params }: SectionPageProps) {
  const { statusPageId } = await params;

  return (
    <PageContainer>
      <PageContent>
        <BrandingTab statusPageId={statusPageId} />
      </PageContent>
    </PageContainer>
  );
}

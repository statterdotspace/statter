import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { instanceApi, userApi } from '@/shared/api';
import {
  PageContainer,
  PageContent,
  PageDescription,
  PageHeader,
  PageTitle,
} from '@/shared/ui/page-wrapper';
import { LicenseSettings } from '@/widgets/license-settings';

export const metadata: Metadata = {
  title: 'License',
};

/** Self-hosted administrators only: anyone else, and the cloud, get a 404. */
export default async function LicensePage() {
  const [config, user] = await Promise.all([instanceApi.getConfigOnServer(), userApi.getMe()]);
  if (config.deploymentMode !== 'self-hosted' || user.role !== 'ADMIN') notFound();

  return (
    <PageContainer>
      <PageHeader>
        <PageTitle>License</PageTitle>
      </PageHeader>
      <PageContent>
        <PageDescription className="mb-6">
          The edition of this instance and the license that unlocks Enterprise features.
        </PageDescription>
        <LicenseSettings />
      </PageContent>
    </PageContainer>
  );
}

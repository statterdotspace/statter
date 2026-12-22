import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { userApi } from '@/shared/api';
import { getServerDeploymentMode } from '@/shared/config';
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
  if (getServerDeploymentMode() !== 'self-hosted') notFound();

  const user = await userApi.getMe();
  if (user.role !== 'ADMIN') notFound();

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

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
import { InstanceSettings } from '@/widgets/instance-settings';

export const metadata: Metadata = {
  title: 'Instance',
};

/** Self-hosted administrators only: anyone else, and the cloud, get a 404. */
export default async function InstancePage() {
  if (getServerDeploymentMode() !== 'self-hosted') notFound();

  const user = await userApi.getMe();
  if (user.role !== 'ADMIN') notFound();

  return (
    <PageContainer>
      <PageHeader>
        <PageTitle>Instance</PageTitle>
      </PageHeader>
      <PageContent>
        <PageDescription className="mb-6">
          Outgoing email, sign-in providers and registration for this instance.
        </PageDescription>
        <InstanceSettings />
      </PageContent>
    </PageContainer>
  );
}

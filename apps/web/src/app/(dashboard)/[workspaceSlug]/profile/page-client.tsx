'use client';

import { useProfileSettings } from '@/features/user';
import {
  PageContainer,
  PageContent,
  PageDescription,
  PageHeader,
  PageTitle,
} from '@/shared/ui/page-wrapper';
import { AccountSettings } from '@/widgets/settings';

const ProfilePageClient = () => {
  const hooks = useProfileSettings();

  return (
    <PageContainer>
      <PageHeader>
        <PageTitle>Profile</PageTitle>
      </PageHeader>
      <PageContent>
        <PageDescription className="mb-6">
          Your personal account — name, password, email and sign-in security.
        </PageDescription>

        <AccountSettings
          user={hooks.userQuery.data}
          isLoading={hooks.userQuery.isLoading}
          hooks={hooks}
        />
      </PageContent>
    </PageContainer>
  );
};

export { ProfilePageClient };

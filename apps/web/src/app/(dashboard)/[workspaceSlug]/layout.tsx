import { notFound, redirect } from 'next/navigation';
import { WorkspaceContextInit } from '@/features/workspace';
import { LicenseBanner } from '@/widgets/license-banner';
import { AppSidebar } from '@/widgets/navigation';
import { userApi, workspaceApi } from '@/shared/api';
import { NO_INDEX_PAGE, ROUTES } from '@/shared/config';
import { TimezoneProvider } from '@/shared/lib/date';
import { OnboardingGuide } from '@/widgets/onboarding/ui/onboarding-guide';
import { GridBackground } from '@/shared/ui/grid-background';
import { AppEnterpriseSlotsProvider } from '@/app/enterprise-slots-provider';

export const metadata = NO_INDEX_PAGE;

interface AppLayoutProps {
  children: React.ReactNode;
  params: Promise<{ workspaceSlug: string }>;
}

export default async function AppLayout({ children, params }: AppLayoutProps) {
  const { workspaceSlug } = await params;

  const [workspaces, currentUser] = await Promise.all([workspaceApi.list(), userApi.getMe()]);

  if (!workspaces.length) {
    redirect(ROUTES.CREATE_WORKSPACE);
  }

  if (!workspaceSlug) {
    redirect(ROUTES.CREATE_WORKSPACE);
  }

  const selectedWorkspace = workspaces.find((workspace) => workspace.slug === workspaceSlug);
  if (!selectedWorkspace) {
    notFound();
  }

  const selectedWorkspaceId = selectedWorkspace.id;
  const selectedWorkspaceSlug = selectedWorkspace.slug;

  return (
    <AppEnterpriseSlotsProvider>
      <TimezoneProvider timezone={currentUser.timezone}>
        <div className="flex h-screen w-full gap-2 overflow-hidden bg-muted p-2 shadow-sm">
          <WorkspaceContextInit workspaceId={selectedWorkspaceId} />
          <AppSidebar
            workspaces={workspaces}
            selectedWorkspaceId={selectedWorkspaceId}
            selectedWorkspaceSlug={selectedWorkspaceSlug}
            currentUser={currentUser}
          />
          <div className="relative isolate flex flex-1 flex-col overflow-hidden rounded-xl bg-background">
            {/* <GridBackground /> */}
            <LicenseBanner
              workspaceSlug={selectedWorkspaceSlug}
              isAdmin={currentUser.role === 'ADMIN'}
            />
            {children}
          </div>
          <OnboardingGuide
            workspaceId={selectedWorkspaceId}
            workspaceSlug={selectedWorkspaceSlug}
            userId={currentUser.id}
          />
        </div>
      </TimezoneProvider>
    </AppEnterpriseSlotsProvider>
  );
}

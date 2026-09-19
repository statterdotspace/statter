import { MemberSelectionProvider } from '@/features/workspace/member-selection/member-selection';
import { SettingsNav } from '@/widgets/navigation';
import { PageHeader, PageTitle } from '@/shared/ui/page-wrapper';

interface SettingsLayoutProps {
  children: React.ReactNode;
  params: Promise<{ workspaceSlug: string }>;
}

export default async function SettingsLayout({ children, params }: SettingsLayoutProps) {
  const { workspaceSlug } = await params;

  return (
    <MemberSelectionProvider>
      <div className="relative flex h-full min-w-0 flex-col overflow-hidden">
        <PageHeader>
          <PageTitle>Settings</PageTitle>
        </PageHeader>
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden [&>main]:pb-28">
          {children}
        </div>
        <SettingsNav workspaceSlug={workspaceSlug} />
      </div>
    </MemberSelectionProvider>
  );
}

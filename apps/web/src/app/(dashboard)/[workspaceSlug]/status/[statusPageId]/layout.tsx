import { StatusPageEditorNav } from '@/widgets/navigation';
import { StatusPageEditorHeader } from '@/widgets/status-pages';

interface StatusPageEditorLayoutProps {
  children: React.ReactNode;
  params: Promise<{ workspaceSlug: string; statusPageId: string }>;
}

export default async function StatusPageEditorLayout({
  children,
  params,
}: StatusPageEditorLayoutProps) {
  const { workspaceSlug, statusPageId } = await params;

  return (
    <div className="relative flex h-full min-w-0 flex-col overflow-hidden">
      <StatusPageEditorHeader workspaceSlug={workspaceSlug} statusPageId={statusPageId} />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden [&>main]:pb-28">{children}</div>
      <StatusPageEditorNav workspaceSlug={workspaceSlug} statusPageId={statusPageId} />
    </div>
  );
}

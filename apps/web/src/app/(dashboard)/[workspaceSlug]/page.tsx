import { redirect } from 'next/navigation';

interface WorkspaceRootPageProps {
  params: Promise<{ workspaceSlug: string }>;
}

export default async function WorkspaceRootPage({ params }: WorkspaceRootPageProps) {
  const { workspaceSlug } = await params;
  redirect(`/${workspaceSlug}/monitors`);
}

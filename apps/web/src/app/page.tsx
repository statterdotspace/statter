import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { workspaceApi } from '@/shared/api';
import { ROUTES, WORKSPACE_COOKIE_NAME } from '@/shared/config';

export default async function RootPage({
  searchParams,
}: {
  searchParams: Promise<{ integrationError?: string }>;
}) {
  const { integrationError } = await searchParams;
  const cookieStore = await cookies();

  const workspaces = await workspaceApi.list();

  if (!workspaces.length) {
    redirect(ROUTES.CREATE_WORKSPACE);
  }

  const workspaceIdFromCookie = cookieStore.get(WORKSPACE_COOKIE_NAME)?.value;
  const selectedWorkspace =
    workspaces.find((workspace) => workspace.id === workspaceIdFromCookie) ?? workspaces[0];

  if (!selectedWorkspace?.slug) {
    redirect(ROUTES.SIGN_IN);
  }

  if (integrationError && /^[a-z_]{1,40}$/.test(integrationError)) {
    redirect(`/${selectedWorkspace.slug}/integrations?error=${integrationError}`);
  }

  redirect(`/${selectedWorkspace.slug}/monitors`);
}

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { workspaceApi } from '@/shared/api';
import { ROUTES, WORKSPACE_COOKIE_NAME } from '@/shared/config';

export default async function RootPage() {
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

  redirect(`/${selectedWorkspace.slug}/monitors`);
}

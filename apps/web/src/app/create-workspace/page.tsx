import { AxiosError } from 'axios';
import { redirect } from 'next/navigation';
import { workspaceApi } from '@/shared/api';
import { NO_INDEX_PAGE, ROUTES } from '@/shared/config';
import { CreateWorkspacePageClient } from './client';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Create workspace',
  ...NO_INDEX_PAGE,
};

export default async function CreateWorkspacePage() {
  try {
    await workspaceApi.list();
  } catch (error) {
    if (error instanceof AxiosError && error.response?.status === 401) {
      redirect(ROUTES.SIGN_IN);
    }
    throw error;
  }

  return <CreateWorkspacePageClient />;
}

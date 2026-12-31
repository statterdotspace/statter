'use client';

import type { BaseSyntheticEvent } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSettings } from '@/entities/workspace';
import { useWorkspaceLogoUpload, useWorkspaceSettingsForm } from '@/features/workspace';
import { workspaceApi } from '@/shared/api';
import { ROUTES, WORKSPACE_COOKIE_NAME } from '@/shared/config';
import {
  PageContainer,
  PageContent,
  PageDescription,
  PageHeader,
  PageTitle,
} from '@/shared/ui/page-wrapper';
import { WorkspaceGeneralSettings } from '@/widgets/settings';

const SettingsPageClient = () => {
  const router = useRouter();
  const params = useParams<{ workspaceSlug: string }>();
  const currentWorkspaceSlug = params?.workspaceSlug;

  const {
    workspaceQuery,
    updateWorkspaceMutation,
    uploadWorkspaceLogoMutation,
    deleteWorkspaceMutation,
  } = useSettings();

  const workspaceSettings = useWorkspaceSettingsForm({
    workspace: workspaceQuery.data,
    onSave: async (payload) => {
      const updatedWorkspace = await updateWorkspaceMutation.mutateAsync(payload);

      if (payload.slug && updatedWorkspace.slug && updatedWorkspace.slug !== currentWorkspaceSlug) {
        router.replace(`/${updatedWorkspace.slug}/settings`);
        router.refresh();
        return updatedWorkspace;
      }

      router.refresh();
      return updatedWorkspace;
    },
    isPending: updateWorkspaceMutation.isPending,
  });

  const workspaceLogoUpload = useWorkspaceLogoUpload({
    onUpload: async (file) => {
      await uploadWorkspaceLogoMutation.mutateAsync(file);
      router.refresh();
    },
    isPending: uploadWorkspaceLogoMutation.isPending,
  });

  // One Save for the whole block. The logo goes first: saving a new slug
  // redirects, so the fields are saved last.
  const handleSaveGeneral = async (event?: BaseSyntheticEvent) => {
    event?.preventDefault();
    if (!(await workspaceLogoUpload.uploadSelected())) return;
    await workspaceSettings.handleSaveWorkspace();
  };

  const handleDeleteWorkspace = async () => {
    try {
      await deleteWorkspaceMutation.mutateAsync();
      document.cookie = `${WORKSPACE_COOKIE_NAME}=;path=/;max-age=0;samesite=lax`;

      const workspaces = await workspaceApi.list();
      const nextWorkspace = workspaces[0];

      if (!nextWorkspace) {
        router.replace(ROUTES.CREATE_WORKSPACE);
        router.refresh();
        return;
      }

      document.cookie = `${WORKSPACE_COOKIE_NAME}=${encodeURIComponent(nextWorkspace.id)};path=/;max-age=31536000;samesite=lax`;
      router.replace(`/${nextWorkspace.slug}/settings`);
      router.refresh();
    } catch {
      // Mutation hook handles toast errors.
    }
  };

  return (
    <PageContainer>
      <PageHeader>
        <PageTitle>Settings</PageTitle>
      </PageHeader>
      <PageContent>
        <PageDescription className="mb-6">
          Your workspace&apos;s name, URL slug and logo, plus the controls to delete it.
        </PageDescription>

        <WorkspaceGeneralSettings
          workspaceName={workspaceSettings.workspaceName}
          workspaceSlug={workspaceSettings.workspaceSlug}
          workspaceLogoUrl={workspaceQuery.data?.logoUrl ?? null}
          isLoading={workspaceQuery.isLoading}
          isSaving={workspaceSettings.isSubmitting || workspaceLogoUpload.isSubmitting}
          isDirty={workspaceSettings.isDirty || workspaceLogoUpload.hasFile}
          isDeleting={deleteWorkspaceMutation.isPending}
          onWorkspaceNameChange={workspaceSettings.onWorkspaceNameChange}
          onWorkspaceSlugChange={workspaceSettings.onWorkspaceSlugChange}
          onSave={handleSaveGeneral}
          logoInputRef={workspaceLogoUpload.inputRef}
          onLogoFileChange={workspaceLogoUpload.onFileChange}
          onSelectLogo={workspaceLogoUpload.selectFile}
          selectedLogoFileName={workspaceLogoUpload.fileName}
          onConfirmDelete={handleDeleteWorkspace}
        />
      </PageContent>
    </PageContainer>
  );
};

export { SettingsPageClient };

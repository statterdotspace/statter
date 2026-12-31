'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, type BaseSyntheticEvent } from 'react';
import { useForm } from 'react-hook-form';
import { slugify } from '@statter/utils';
import { updateWorkspaceSchema } from '@/entities';
import type { UpdateWorkspacePayload, Workspace } from '@/entities';

const workspaceSettingsDefaults: UpdateWorkspacePayload = {
  name: '',
  slug: '',
};

const WORKSPACE_NAME_MAX_LENGTH = 32;
const WORKSPACE_SLUG_MAX_LENGTH = 48;

const normalizeWorkspaceName = (value: string): string => {
  return value.slice(0, WORKSPACE_NAME_MAX_LENGTH);
};

const normalizeWorkspaceSlug = (value: string): string => {
  return slugify(value).slice(0, WORKSPACE_SLUG_MAX_LENGTH);
};

interface UseWorkspaceSettingsFormOptions {
  workspace?: Workspace;
  onSave: (payload: UpdateWorkspacePayload) => Promise<Workspace>;
  isPending: boolean;
}

const useWorkspaceSettingsForm = ({
  workspace,
  onSave,
  isPending,
}: UseWorkspaceSettingsFormOptions) => {
  const form = useForm<UpdateWorkspacePayload>({
    resolver: zodResolver(updateWorkspaceSchema),
    defaultValues: workspaceSettingsDefaults,
  });

  const reset = () => {
    if (!workspace) {
      form.reset(workspaceSettingsDefaults);
      return;
    }

    form.reset({ name: workspace.name, slug: workspace.slug });
  };

  useEffect(() => {
    reset();
  }, [workspace]);

  const workspaceName = form.watch('name') ?? '';
  const workspaceSlug = form.watch('slug') ?? '';

  const onWorkspaceNameChange = (value: string) => {
    form.setValue('name', normalizeWorkspaceName(value), {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const onWorkspaceSlugChange = (value: string) => {
    form.setValue('slug', normalizeWorkspaceSlug(value), {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  /** Whether name or slug differ from what is stored. */
  const isDirty =
    Boolean(workspace) &&
    (workspaceName.trim() !== workspace?.name || workspaceSlug !== workspace?.slug);

  /**
   * Saves name and slug together, sending only what changed. Resolves `true`
   * once the workspace is saved (or there was nothing to save).
   */
  const handleSaveWorkspace = async (event?: BaseSyntheticEvent): Promise<boolean> => {
    let saved = false;

    await form.handleSubmit(async (values) => {
      const name = values.name?.trim() ?? '';
      const slug = normalizeWorkspaceSlug(values.slug ?? '');

      if (!name) {
        form.setError('name', { type: 'validate', message: 'Workspace name is required' });
        return;
      }
      if (!slug) {
        form.setError('slug', { type: 'validate', message: 'Workspace slug is required' });
        return;
      }

      form.setValue('slug', slug, { shouldDirty: true, shouldValidate: true });

      const payload: UpdateWorkspacePayload = {};
      if (name !== workspace?.name) payload.name = name;
      if (slug !== workspace?.slug) payload.slug = slug;

      if (Object.keys(payload).length === 0) {
        saved = true;
        return;
      }

      try {
        await onSave(payload);
        saved = true;
      } catch {
        // Mutation hook handles toast errors.
      }
    })(event);

    return saved;
  };

  return {
    form,
    workspaceName,
    workspaceSlug,
    onWorkspaceNameChange,
    onWorkspaceSlugChange,
    isDirty,
    handleSaveWorkspace,
    isSubmitting: isPending,
    reset,
  };
};

export { useWorkspaceSettingsForm };

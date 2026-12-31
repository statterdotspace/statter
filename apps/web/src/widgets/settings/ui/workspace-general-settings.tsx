import { useInstanceConfig } from '@/entities/instance';
import { WorkspaceSlugInput } from '@/entities/workspace';
import type { BaseSyntheticEvent, ChangeEvent, RefObject } from 'react';
import { Building2, Trash2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@statter/ui/components/alert-dialog';
import { Button } from '@statter/ui/components/button';
import { Input } from '@statter/ui/components/input';
import { SettingsRow, SettingsSection, SettingsSkeleton } from '@/shared/ui/settings-layout';

interface WorkspaceGeneralSettingsProps {
  workspaceName: string;
  workspaceSlug: string;
  workspaceLogoUrl: string | null;
  isLoading: boolean;
  isSaving: boolean;
  /** Name, slug or a selected logo differ from what is saved. */
  isDirty: boolean;
  isDeleting: boolean;
  onWorkspaceNameChange: (value: string) => void;
  onWorkspaceSlugChange: (value: string) => void;
  onSave: (event?: BaseSyntheticEvent) => void;
  logoInputRef: RefObject<HTMLInputElement | null>;
  onLogoFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onSelectLogo: () => void;
  selectedLogoFileName: string | null;
  onConfirmDelete: () => void;
}

const WorkspaceGeneralSettings = ({
  workspaceName,
  workspaceSlug,
  workspaceLogoUrl,
  isLoading,
  isSaving,
  isDirty,
  isDeleting,
  onWorkspaceNameChange,
  onWorkspaceSlugChange,
  onSave,
  logoInputRef,
  onLogoFileChange,
  onSelectLogo,
  selectedLogoFileName,
  onConfirmDelete,
}: WorkspaceGeneralSettingsProps) => {
  const { uploadsEnabled } = useInstanceConfig();

  if (isLoading) {
    return <SettingsSkeleton sections={[uploadsEnabled ? 3 : 2, 1]} />;
  }

  return (
    <div className="flex flex-col gap-8">
      <form onSubmit={onSave}>
        <SettingsSection title="General" description="How this workspace is named and addressed.">
          <SettingsRow
            label="Workspace name"
            htmlFor="workspace-name"
            description="The name of your workspace on Statter. Max 32 characters."
          >
            <Input
              id="workspace-name"
              value={workspaceName}
              maxLength={32}
              placeholder="Workspace name"
              onChange={(event) => onWorkspaceNameChange(event.target.value)}
            />
          </SettingsRow>

          <SettingsRow
            label="Workspace slug"
            htmlFor="workspace-slug"
            description="Your workspace's unique slug on Statter. Only lowercase letters, numbers, and dashes. Max 48 characters."
          >
            <WorkspaceSlugInput
              id="workspace-slug"
              value={workspaceSlug}
              maxLength={48}
              placeholder="workspace-slug"
              onChange={(event) => onWorkspaceSlugChange(event.target.value)}
            />
          </SettingsRow>

          {uploadsEnabled ? (
            <SettingsRow
              label="Workspace logo"
              description={
                selectedLogoFileName ? (
                  <span className="block truncate" title={selectedLogoFileName}>
                    Selected: {selectedLogoFileName}. It is uploaded when you save.
                  </span>
                ) : (
                  'Recommended size: 160x160px.'
                )
              }
            >
              <div className="flex items-center justify-end gap-3">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={onLogoFileChange}
                  className="hidden"
                />
                <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/40">
                  {workspaceLogoUrl ? (
                    <img
                      src={workspaceLogoUrl}
                      alt="Workspace logo"
                      className="size-full object-cover"
                    />
                  ) : (
                    <Building2 className="size-5 text-muted-foreground" />
                  )}
                </div>
                <Button type="button" variant="outline" onClick={onSelectLogo}>
                  Select Logo
                </Button>
              </div>
            </SettingsRow>
          ) : null}

          <div className="flex items-center justify-end gap-3 bg-muted/30 px-3 py-2.5">
            {isDirty && !isSaving ? (
              <span className="text-xs text-muted-foreground">Unsaved changes</span>
            ) : null}
            <Button
              type="submit"
              disabled={
                isLoading || isSaving || !isDirty || !workspaceName.trim() || !workspaceSlug.trim()
              }
            >
              {isSaving ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </SettingsSection>
      </form>

      <SettingsSection title="Danger zone">
        <SettingsRow
          label={<span className="text-destructive">Delete workspace</span>}
          description="Permanently delete this workspace and all related monitors and incidents."
          align="end"
        >
          <AlertDialog>
            <AlertDialogTrigger
              render={
                <Button type="button" variant="destructive" disabled={isLoading || isDeleting} />
              }
            >
              <>
                <Trash2 className="size-4" />
                {isDeleting ? 'Deleting...' : 'Delete Workspace'}
              </>
            </AlertDialogTrigger>

            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete workspace?</AlertDialogTitle>
                <AlertDialogDescription>
                  This action cannot be undone. This will permanently delete your workspace.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  onClick={onConfirmDelete}
                  disabled={isDeleting}
                >
                  {isDeleting ? 'Deleting...' : 'Delete Workspace'}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </SettingsRow>
      </SettingsSection>
    </div>
  );
};

export { WorkspaceGeneralSettings };

'use client';

import {
  PageContainer,
  PageContent,
  PageDescription,
  PageHeader,
  PageTitle,
} from '@/shared/ui/page-wrapper';
import {
  CopyInviteLink,
  InviteMembersDialog,
  useMembersDisplay,
  useWorkspaceMembers,
  WorkspaceMembersDisplay,
  WorkspaceMembersSettings,
} from '@/widgets/settings';
import { PendingVerificationsCard } from '@/widgets/pending-verifications';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@statter/ui/components/alert-dialog';

const MembersPageClient = () => {
  const members = useWorkspaceMembers();
  const { deleteTarget, processingRowId } = members;
  const membersDisplay = useMembersDisplay();
  const { display } = membersDisplay;

  return (
    <PageContainer>
      <PageHeader>
        <PageTitle>Members</PageTitle>
        <div className="flex flex-wrap items-center gap-2">
          <InviteMembersDialog onInvited={members.refreshMembers} />
          <CopyInviteLink />
        </div>
      </PageHeader>
      <PageContent>
        <PageDescription className="mb-5">
          People with access to this workspace, plus invitations still waiting to be accepted.
        </PageDescription>
        <PendingVerificationsCard />
        <WorkspaceMembersDisplay
          className="mb-3"
          viewMode={display.viewMode}
          onViewModeChange={membersDisplay.setViewMode}
          displayProperties={display.displayProperties}
          onDisplayPropertiesChange={membersDisplay.setDisplayProperties}
        />
        <WorkspaceMembersSettings
          rows={members.rows}
          meta={members.meta}
          page={members.page}
          isLoading={members.isLoading}
          processingRowId={processingRowId}
          viewMode={display.viewMode}
          displayProperties={display.displayProperties}
          onRevoke={members.openDeleteDialog}
          onRemove={members.openDeleteDialog}
          onPageChange={members.setPage}
        />
        <AlertDialog open={Boolean(deleteTarget)} onOpenChange={members.handleDeleteOpenChange}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {deleteTarget?.status === 'invited' ? 'Revoke invitation?' : 'Delete member?'}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {deleteTarget?.status === 'invited'
                  ? `This will revoke the invitation for “${deleteTarget.email}”. This action cannot be undone.`
                  : `This will remove “${deleteTarget?.email ?? ''}” from this workspace. This action cannot be undone.`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={processingRowId !== null}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                disabled={processingRowId !== null}
                onClick={(event) => {
                  event.preventDefault();
                  void members.handleConfirmDelete();
                }}
              >
                {processingRowId !== null
                  ? deleteTarget?.status === 'invited'
                    ? 'Revoking...'
                    : 'Deleting...'
                  : deleteTarget?.status === 'invited'
                    ? 'Revoke invitation'
                    : 'Delete member'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </PageContent>
    </PageContainer>
  );
};

export { MembersPageClient };

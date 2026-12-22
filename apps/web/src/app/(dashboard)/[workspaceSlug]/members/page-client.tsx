'use client';

import { useEffect, useRef, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getErrorMessage, workspaceApi } from '@/shared/api';
import {
  PageContainer,
  PageContent,
  PageDescription,
  PageHeader,
  PageTitle,
} from '@/shared/ui/page-wrapper';
import { CopyInviteLink, InviteMembersDialog, WorkspaceMembersSettings } from '@/widgets/settings';
import { PendingVerificationsCard } from '@/widgets/pending-verifications';
import { toast } from 'sonner';
import type { WorkspaceMemberRow } from '@/entities';
import { useMemberSelection } from '@/features/workspace/member-selection/member-selection';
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

const MEMBERS_PAGE_SIZE = 10;

const MembersPageClient = () => {
  const queryClient = useQueryClient();
  const selection = useMemberSelection();
  const [deleteTarget, setDeleteTarget] = useState<WorkspaceMemberRow | null>(null);
  const deleting = useRef(false);
  const [page, setPage] = useState(1);
  const [processingRowId, setProcessingRowId] = useState<string | null>(null);

  const membersQuery = useQuery({
    queryKey: ['workspace-members', page, MEMBERS_PAGE_SIZE],
    placeholderData: keepPreviousData,
    queryFn: () =>
      workspaceApi.listMembers({
        page,
        perPage: MEMBERS_PAGE_SIZE,
      }),
  });

  const revokeInvitationMutation = useMutation({
    mutationFn: (invitationId: string) => workspaceApi.revokeInvitation(invitationId),
  });

  const removeMemberMutation = useMutation({
    mutationFn: (memberId: string) => workspaceApi.removeMember(memberId),
  });

  const refreshMembers = async () => {
    await queryClient.invalidateQueries({ queryKey: ['workspace-members'] });
  };

  const openDeleteDialog = (id: string) => {
    const row = membersQuery.data?.data.find((member) => member.id === id);
    if (row && !deleting.current) setDeleteTarget(row);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting.current) return;
    deleting.current = true;
    setProcessingRowId(deleteTarget.id);
    try {
      if (deleteTarget.status === 'invited') {
        await revokeInvitationMutation.mutateAsync(deleteTarget.id);
        toast.success('Invitation revoked.');
      } else {
        await removeMemberMutation.mutateAsync(deleteTarget.id);
        toast.success('Member removed.');
      }
      selection.toggle(deleteTarget, false);
      setDeleteTarget(null);
      await refreshMembers();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      deleting.current = false;
      setProcessingRowId(null);
    }
  };

  useEffect(() => {
    const totalPages = membersQuery.data?.meta.totalPages ?? 1;
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [membersQuery.data?.meta.totalPages, page]);

  return (
    <PageContainer>
      <PageHeader>
        <PageTitle>Members</PageTitle>
        <div className="flex flex-wrap items-center gap-2">
          <InviteMembersDialog onInvited={refreshMembers} />
          <CopyInviteLink />
        </div>
      </PageHeader>
      <PageContent>
        <PageDescription className="mb-6">
          People with access to this workspace, plus invitations still waiting to be accepted.
        </PageDescription>
        <PendingVerificationsCard />
        <WorkspaceMembersSettings
          rows={membersQuery.data?.data ?? []}
          meta={membersQuery.data?.meta}
          page={page}
          isLoading={membersQuery.isLoading}
          processingRowId={processingRowId}
          onRevoke={openDeleteDialog}
          onRemove={openDeleteDialog}
          onPageChange={setPage}
        />
        <AlertDialog
          open={Boolean(deleteTarget)}
          onOpenChange={(open) => {
            if (!open && !deleting.current) setDeleteTarget(null);
          }}
        >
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
                  void handleConfirmDelete();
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

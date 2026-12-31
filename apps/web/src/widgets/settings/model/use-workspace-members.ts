'use client';

import { useEffect, useRef, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { WorkspaceMemberRow } from '@/entities';
import { useMemberSelection } from '@/features/workspace/member-selection/member-selection';
import { getErrorMessage, workspaceApi } from '@/shared/api';

const MEMBERS_PAGE_SIZE = 10;

/** The members page: one page of members and invitations, and the remove/revoke confirmation. */
const useWorkspaceMembers = () => {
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

  const handleDeleteOpenChange = (open: boolean) => {
    if (!open && !deleting.current) setDeleteTarget(null);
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

  return {
    rows: membersQuery.data?.data ?? [],
    meta: membersQuery.data?.meta,
    isLoading: membersQuery.isLoading,
    page,
    setPage,
    processingRowId,
    deleteTarget,
    refreshMembers,
    openDeleteDialog,
    handleDeleteOpenChange,
    handleConfirmDelete,
  };
};

export { MEMBERS_PAGE_SIZE, useWorkspaceMembers };

'use client';

import { createContext, useContext, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { WorkspaceMemberRow } from '@/entities';
import { getErrorMessage, workspaceApi } from '@/shared/api';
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

const MemberSelectionContext = createContext<{
  selected: Map<string, WorkspaceMemberRow>;
  toggle: (row: WorkspaceMemberRow, checked: boolean) => void;
  clear: () => void;
  removeSelected: () => void;
  isDeleting: boolean;
} | null>(null);

function SelectionState({ children }: { children: ReactNode }) {
  const [selected, setSelected] = useState(new Map<string, WorkspaceMemberRow>());
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const deleting = useRef(false);
  const queryClient = useQueryClient();
  const toggle = (row: WorkspaceMemberRow, checked: boolean) => {
    if (deleting.current) return;
    setSelected((previous) => {
      const next = new Map(previous);
      if (checked) next.set(row.id, row);
      else next.delete(row.id);
      return next;
    });
  };
  const clear = () => {
    if (!deleting.current) setSelected(new Map());
  };
  const removeSelected = async () => {
    if (deleting.current || selected.size === 0) return;
    deleting.current = true;
    setIsDeleting(true);
    const failed = new Map<string, WorkspaceMemberRow>();
    let removed = 0;
    let errorMessage = '';
    try {
      // Sequential requests preserve the backend's last-owner checks.
      for (const row of selected.values()) {
        try {
          if (row.status === 'invited') await workspaceApi.revokeInvitation(row.id);
          else await workspaceApi.removeMember(row.id);
          removed += 1;
        } catch (error) {
          failed.set(row.id, row);
          errorMessage = getErrorMessage(error);
        }
      }
      setSelected(failed);
      if (removed)
        toast.success(`${removed} selected ${removed === 1 ? 'entry' : 'entries'} deleted.`);
      if (failed.size)
        toast.error(
          `${failed.size} ${failed.size === 1 ? 'member' : 'members'} could not be deleted. ${errorMessage}`
        );
      setIsDeleteOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['workspace-members'] });
    } finally {
      deleting.current = false;
      setIsDeleting(false);
    }
  };
  const memberCount = [...selected.values()].filter((row) => row.status === 'active').length;
  const invitationCount = selected.size - memberCount;
  const description = [
    memberCount > 0
      ? `remove ${memberCount} selected member${memberCount === 1 ? '' : 's'} from this workspace`
      : '',
    invitationCount > 0
      ? `revoke ${invitationCount} selected invitation${invitationCount === 1 ? '' : 's'}`
      : '',
  ]
    .filter(Boolean)
    .join(' and ');

  return (
    <MemberSelectionContext.Provider
      value={{
        selected,
        toggle,
        clear,
        removeSelected: () => {
          if (selected.size > 0 && !deleting.current) setIsDeleteOpen(true);
        },
        isDeleting,
      }}
    >
      {children}
      <AlertDialog
        open={isDeleteOpen}
        onOpenChange={(open) => {
          if (!deleting.current) setIsDeleteOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {invitationCount === 0
                ? 'Delete member?'
                : memberCount === 0
                  ? 'Revoke invitation?'
                  : 'Delete selected members and invitations?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              This will {description}. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeleting || selected.size === 0}
              onClick={(event) => {
                event.preventDefault();
                void removeSelected();
              }}
            >
              {isDeleting
                ? 'Deleting...'
                : invitationCount === 0
                  ? 'Delete members'
                  : memberCount === 0
                    ? 'Revoke invitations'
                    : 'Delete selected'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </MemberSelectionContext.Provider>
  );
}

export function MemberSelectionProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return <SelectionState key={pathname}>{children}</SelectionState>;
}

export function useMemberSelection() {
  const value = useContext(MemberSelectionContext);
  if (!value) throw new Error('MemberSelectionProvider is required');
  return value;
}

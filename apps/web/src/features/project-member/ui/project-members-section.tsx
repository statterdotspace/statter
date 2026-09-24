'use client';

import { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2, UserPlus } from 'lucide-react';
import type { ProjectMember } from '@/entities';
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
import { Badge } from '@statter/ui/components/badge';
import { Button } from '@statter/ui/components/button';
import { Spinner } from '@statter/ui/components/spinner';
import { useProjectMembers } from '../model/use-project-members';
import { MemberFormDialog, type MemberFormResult } from './member-form-dialog';
import { Card } from '@statter/ui/components';

interface ProjectMembersSectionProps {
  projectId: string;
}

const ProjectMembersSection = ({ projectId }: ProjectMembersSectionProps) => {
  const {
    members,
    monitors,
    workspaceMembers,
    isLoading,
    addMember,
    updateMember,
    removeMember,
    isAdding,
    isUpdating,
    isRemoving,
  } = useProjectMembers(projectId);

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editing, setEditing] = useState<ProjectMember | null>(null);
  const [removing, setRemoving] = useState<ProjectMember | null>(null);

  const memberUserIds = useMemo(() => new Set(members.map((member) => member.userId)), [members]);

  const availableUsers = useMemo(
    () => workspaceMembers.filter((row) => row.userId && !memberUserIds.has(row.userId)),
    [workspaceMembers, memberUserIds]
  );

  const monitorNameById = useMemo(
    () => new Map(monitors.map((monitor) => [monitor.id, monitor.name])),
    [monitors]
  );

  const handleAdd = async (result: MemberFormResult) => {
    await addMember({ userId: result.userId, role: result.role, monitorIds: result.monitorIds });
    setIsAddOpen(false);
  };

  const handleEdit = async (result: MemberFormResult) => {
    if (!editing) return;
    await updateMember(editing.id, { role: result.role, monitorIds: result.monitorIds });
    setEditing(null);
  };

  const handleRemove = async () => {
    if (!removing) return;
    await removeMember(removing.id);
    setRemoving(null);
  };

  const memberName = (member: ProjectMember) => {
    if (!member.user) return member.userId;
    const full = [member.user.firstName, member.user.lastName].filter(Boolean).join(' ').trim();
    return full || member.user.email;
  };

  const scopeLabel = (member: ProjectMember) => {
    if (member.monitorIds.length === 0) return 'All monitors';
    const names = member.monitorIds
      .map((id) => monitorNameById.get(id))
      .filter(Boolean)
      .slice(0, 2)
      .join(', ');
    const extra = member.monitorIds.length > 2 ? ` +${member.monitorIds.length - 2}` : '';
    return names ? `${names}${extra}` : `${member.monitorIds.length} monitor(s)`;
  };

  return (
    <Card className="flex flex-col gap-4 p-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold">Members</h2>
          <p className="text-muted-foreground text-sm">
            Give people access to this project and, optionally, to only certain monitors in it.
          </p>
        </div>
        <Button variant={'outline'} onClick={() => setIsAddOpen(true)}>
          <Plus className="size-4" />
          Add member
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-6">
          <Spinner />
        </div>
      ) : members.length === 0 ? (
        <div className="text-muted-foreground flex flex-col items-center gap-2 py-8 text-sm">
          <UserPlus className="size-6" />
          <p>No members yet. Add a workspace member to scope their access to this project.</p>
        </div>
      ) : (
        <ul className="flex flex-col divide-y">
          {members.map((member) => (
            <li key={member.id} className="flex items-center justify-between gap-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{memberName(member)}</p>
                <p className="text-muted-foreground truncate text-xs">
                  {member.user?.email ?? member.userId}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="capitalize">
                  {member.role}
                </Badge>
                <Badge variant="outline">{scopeLabel(member)}</Badge>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Edit access"
                  onClick={() => setEditing(member)}
                >
                  <Pencil className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Remove member"
                  onClick={() => setRemoving(member)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <MemberFormDialog
        open={isAddOpen}
        onOpenChange={setIsAddOpen}
        mode="add"
        monitors={monitors}
        availableUsers={availableUsers}
        isSubmitting={isAdding}
        onSubmit={handleAdd}
      />

      <MemberFormDialog
        open={Boolean(editing)}
        onOpenChange={(open) => !open && setEditing(null)}
        mode="edit"
        monitors={monitors}
        member={editing}
        isSubmitting={isUpdating}
        onSubmit={handleEdit}
      />

      <AlertDialog open={Boolean(removing)} onOpenChange={(open) => !open && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove member?</AlertDialogTitle>
            <AlertDialogDescription>
              {removing ? memberName(removing) : 'This member'} will lose access to this project.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isRemoving}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleRemove} disabled={isRemoving}>
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
};

export { ProjectMembersSection };

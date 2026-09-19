'use client';

import { useEffect, useState } from 'react';
import type { Monitor, ProjectMember, ProjectMemberRole, WorkspaceMemberRow } from '@/entities';
import { Button } from '@statter/ui/components/button';
import { Checkbox } from '@statter/ui/components/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@statter/ui/components/dialog';
import { FieldLabel } from '@statter/ui/components/field-label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@statter/ui/components/select';

const ROLE_ITEMS: Record<ProjectMemberRole, string> = {
  viewer: 'Viewer',
  editor: 'Editor',
};

export interface MemberFormResult {
  userId: string;
  role: ProjectMemberRole;
  monitorIds: string[];
}

interface MemberFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'add' | 'edit';
  monitors: Monitor[];
  /** Workspace users available to add (add mode only). */
  availableUsers?: WorkspaceMemberRow[];
  /** Existing member being edited (edit mode only). */
  member?: ProjectMember | null;
  isSubmitting: boolean;
  onSubmit: (result: MemberFormResult) => void;
}

const MemberFormDialog = ({
  open,
  onOpenChange,
  mode,
  monitors,
  availableUsers = [],
  member,
  isSubmitting,
  onSubmit,
}: MemberFormDialogProps) => {
  const [userId, setUserId] = useState('');
  const [role, setRole] = useState<ProjectMemberRole>('viewer');
  const [monitorIds, setMonitorIds] = useState<string[]>([]);

  // Reset the form whenever the dialog opens for a new target.
  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && member) {
      setUserId(member.userId);
      setRole(member.role);
      setMonitorIds(member.monitorIds);
    } else {
      setUserId('');
      setRole('viewer');
      setMonitorIds([]);
    }
  }, [open, mode, member]);

  const toggleMonitor = (monitorId: string, checked: boolean) => {
    setMonitorIds((previous) =>
      checked ? [...previous, monitorId] : previous.filter((id) => id !== monitorId)
    );
  };

  const canSubmit = mode === 'edit' ? true : Boolean(userId);

  const handleSubmit = () => {
    if (!canSubmit) return;
    onSubmit({ userId, role, monitorIds });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{mode === 'add' ? 'Add member' : 'Edit access'}</DialogTitle>
          <DialogDescription>
            Choose which monitors this member can access. Leave everything unchecked to grant access
            to all monitors in the project.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 px-6 py-5">
          {mode === 'add' ? (
            <div className="flex flex-col gap-1.5">
              <FieldLabel htmlFor="project-member-user">Workspace member</FieldLabel>
              <Select
                items={Object.fromEntries(
                  availableUsers.map((member) => [member.userId, member.email])
                )}
                value={userId || undefined}
                onValueChange={(value) => setUserId(value ?? '')}
              >
                <SelectTrigger id="project-member-user" className="w-full">
                  <SelectValue placeholder="Select a member" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {availableUsers.length === 0 ? (
                      <SelectItem value="__none__" disabled>
                        No available members
                      </SelectItem>
                    ) : (
                      availableUsers.map((user) => (
                        <SelectItem key={user.id} value={user.userId ?? user.id}>
                          {user.email}
                        </SelectItem>
                      ))
                    )}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <FieldLabel htmlFor="project-member-role">Role</FieldLabel>
            <Select
              value={role}
              items={Object.fromEntries(Object.entries(ROLE_ITEMS).map(([k, v]) => [k, v]))}
              onValueChange={(value) => setRole(value as ProjectMemberRole)}
            >
              <SelectTrigger id="project-member-role" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {(Object.keys(ROLE_ITEMS) as ProjectMemberRole[]).map((value) => (
                    <SelectItem key={value} value={value}>
                      {ROLE_ITEMS[value]}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-2">
            <FieldLabel
              htmlFor="project-member-monitors"
              hint="Restrict access to specific monitors. No selection means access to all monitors in the project."
            >
              Monitor access
            </FieldLabel>
            <div
              id="project-member-monitors"
              className="flex max-h-56 flex-col gap-2 overflow-y-auto rounded-md border p-3"
            >
              {monitors.length === 0 ? (
                <p className="text-muted-foreground text-sm">This project has no monitors yet.</p>
              ) : (
                monitors.map((monitor) => (
                  <label
                    key={monitor.id}
                    className="flex cursor-pointer items-center gap-2 text-sm"
                  >
                    <Checkbox
                      checked={monitorIds.includes(monitor.id)}
                      onCheckedChange={(checked) => toggleMonitor(monitor.id, checked === true)}
                    />
                    <span>{monitor.name}</span>
                  </label>
                ))
              )}
            </div>
            <p className="text-muted-foreground text-xs">
              {monitorIds.length === 0
                ? 'Access to all monitors in the project.'
                : `Access restricted to ${monitorIds.length} monitor(s).`}
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!canSubmit || isSubmitting}>
            {mode === 'add' ? 'Add member' : 'Save changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { MemberFormDialog };

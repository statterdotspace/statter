'use client';

import { WorkspaceRoleBadge, type WorkspaceMemberRow as WorkspaceMember } from '@/entities';
import { Checkbox } from '@statter/ui/components/checkbox';
import { TableCell, TableRow } from '@statter/ui/components/table';
import { WorkspaceMemberAction } from './workspace-member-action';
import { WorkspaceMemberIcon, WorkspaceMemberStatusIndicator } from './workspace-member-meta';

interface WorkspaceMemberItemProps {
  row: WorkspaceMember;
  has: (property: string) => boolean;
  canManage: boolean;
  isSelected: boolean;
  /** The row's own delete is in flight, or a bulk delete is. */
  isBusy: boolean;
  onToggleSelect: (row: WorkspaceMember, checked: boolean) => void;
  onRevoke: (invitationId: string) => void;
  onRemove: (memberId: string) => void;
}

const WorkspaceMemberRow = ({
  row,
  has,
  canManage,
  isSelected,
  isBusy,
  onToggleSelect,
  onRevoke,
  onRemove,
}: WorkspaceMemberItemProps) => (
  <TableRow
    data-checked={isSelected}
    className="h-11 hover:bg-muted/40 data-[checked=true]:bg-muted/60"
  >
    <TableCell className="w-9 py-1.5 pr-0">
      {canManage ? (
        <Checkbox
          aria-label={`Select ${row.email}`}
          checked={isSelected}
          onCheckedChange={(checked) => onToggleSelect(row, checked === true)}
          disabled={isBusy}
        />
      ) : null}
    </TableCell>
    <TableCell className="max-w-[360px] py-1.5">
      <span className="flex min-w-0 items-center gap-2">
        {has('icon') ? (
          <WorkspaceMemberIcon status={row.status} className="size-3.5 text-muted-foreground" />
        ) : null}
        <span className="truncate font-medium text-foreground" title={row.email}>
          {row.email}
        </span>
      </span>
    </TableCell>
    {has('role') ? (
      <TableCell className="py-1.5">
        <WorkspaceRoleBadge role={row.role} />
      </TableCell>
    ) : null}
    {has('status') ? (
      <TableCell className="py-1.5">
        <WorkspaceMemberStatusIndicator status={row.status} />
      </TableCell>
    ) : null}
    <TableCell className="py-1.5 text-right">
      <WorkspaceMemberAction
        row={row}
        disabled={!canManage || isBusy}
        onRevoke={onRevoke}
        onRemove={onRemove}
      />
    </TableCell>
  </TableRow>
);

export { WorkspaceMemberRow };
export type { WorkspaceMemberItemProps };

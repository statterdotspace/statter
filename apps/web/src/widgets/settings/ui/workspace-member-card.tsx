'use client';

import { WorkspaceRoleBadge } from '@/entities';
import { Checkbox } from '@statter/ui/components/checkbox';
import { cn } from '@/shared/lib/utils';
import { WorkspaceMemberAction } from './workspace-member-action';
import { WorkspaceMemberIcon, WorkspaceMemberStatusIndicator } from './workspace-member-meta';
import type { WorkspaceMemberItemProps } from './workspace-member-row';

/** One member or invitation as a card; the avatar turns into the selection checkbox on hover. */
const WorkspaceMemberCard = ({
  row,
  has,
  canManage,
  isSelected,
  isBusy,
  onToggleSelect,
  onRevoke,
  onRemove,
}: WorkspaceMemberItemProps) => (
  <article
    data-checked={isSelected}
    className="group flex items-center gap-3 rounded-xl border border-border bg-background px-4 py-3 shadow-xs transition-colors hover:border-foreground/25 data-[checked=true]:border-foreground/25"
  >
    <div className="relative flex size-11 shrink-0 items-center justify-center">
      <div
        className={cn(
          'pointer-events-none absolute flex size-11 items-center justify-center rounded-full border border-border text-muted-foreground transition-opacity',
          canManage && (isSelected ? 'opacity-0' : 'opacity-100 group-hover:opacity-0'),
          !has('icon') && 'border-dashed text-transparent'
        )}
        title={row.status === 'invited' ? 'Invitation' : 'Member'}
      >
        <WorkspaceMemberIcon status={row.status} className="size-5" />
      </div>
      {canManage ? (
        <Checkbox
          aria-label={`Select ${row.email}`}
          checked={isSelected}
          onCheckedChange={(checked) => onToggleSelect(row, checked === true)}
          disabled={isBusy}
          className={cn(
            'size-11 rounded-full border-border bg-transparent transition-opacity data-checked:border-foreground data-checked:bg-foreground data-checked:text-background [&_[data-slot=checkbox-indicator]>svg]:size-5',
            isSelected
              ? 'pointer-events-auto opacity-100'
              : 'pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 focus-visible:pointer-events-auto focus-visible:opacity-100'
          )}
        />
      ) : null}
    </div>

    <div className="min-w-0 flex-1 space-y-1.5 px-1 py-0.5">
      <div className="flex min-w-0 items-center gap-3">
        <p
          className="min-w-0 truncate text-md leading-none font-semibold text-foreground"
          title={row.email}
        >
          {row.email}
        </p>
        {has('role') ? <WorkspaceRoleBadge role={row.role} /> : null}
      </div>
      {has('status') ? (
        <div className="flex items-center text-xs text-muted-foreground">
          <WorkspaceMemberStatusIndicator status={row.status} />
        </div>
      ) : null}
    </div>

    <WorkspaceMemberAction
      row={row}
      disabled={!canManage || isBusy}
      onRevoke={onRevoke}
      onRemove={onRemove}
    />
  </article>
);

export { WorkspaceMemberCard };

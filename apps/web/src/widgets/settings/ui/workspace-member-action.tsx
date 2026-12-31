'use client';

import { MailMinus, Trash2 } from 'lucide-react';
import type { WorkspaceMemberRow } from '@/entities';
import { Button } from '@statter/ui/components/button';

/** Remove / Revoke, always on screen; disabled when the viewer may not manage the row. */
const WorkspaceMemberAction = ({
  row,
  disabled,
  onRevoke,
  onRemove,
}: {
  row: WorkspaceMemberRow;
  disabled: boolean;
  onRevoke: (invitationId: string) => void;
  onRemove: (memberId: string) => void;
}) => {
  const isInvited = row.status === 'invited';

  return (
    <Button
      type="button"
      variant="outline"
      onClick={() => (isInvited ? onRevoke(row.id) : onRemove(row.id))}
      disabled={disabled}
      aria-label={`${isInvited ? 'Revoke invitation for' : 'Remove'} ${row.email}`}
    >
      {isInvited ? <MailMinus className="mr-1 size-4" /> : <Trash2 className="mr-1 size-4" />}
      {isInvited ? 'Revoke' : 'Remove'}
    </Button>
  );
};

export { WorkspaceMemberAction };

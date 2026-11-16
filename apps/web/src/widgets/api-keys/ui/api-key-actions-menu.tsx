import { Ban, EllipsisVertical, Pencil, Trash } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@statter/ui/components/dropdown-menu';

interface ApiKeyActionsMenuProps {
  /** Revoking and editing only make sense while the key still works. */
  isActive: boolean;
  onEdit: () => void;
  onRevoke: () => void;
  onDelete: () => void;
}

const ApiKeyActionsMenu = ({ isActive, onEdit, onRevoke, onDelete }: ApiKeyActionsMenuProps) => {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="API key actions"
            className="rounded-xl border border-transparent text-neutral-600 hover:border-neutral-200"
          />
        }
      >
        <EllipsisVertical className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        {isActive ? (
          <>
            <DropdownMenuItem onClick={onEdit}>
              <Pencil className="size-3.5" />
              Edit key
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onClick={onRevoke}>
              <Ban className="size-3.5" />
              Revoke key
            </DropdownMenuItem>
          </>
        ) : null}
        <DropdownMenuItem variant="destructive" onClick={onDelete}>
          <Trash className="size-3.5" />
          Delete key
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export { ApiKeyActionsMenu };

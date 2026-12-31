import { Ban, EllipsisVertical, Pencil, Trash } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@statter/ui/components/dropdown-menu';
import { cn } from '@/shared/lib/utils';

interface ApiKeyActionsMenuProps {
  isActive: boolean;
  onEdit: () => void;
  onRevoke: () => void;
  onDelete: () => void;
  /**
   * Hide the trigger until the surrounding `group/row` is hovered or focused.
   * It stays visible while its menu is open.
   */
  revealOnHover?: boolean;
}

const ApiKeyActionsMenu = ({
  isActive,
  onEdit,
  onRevoke,
  onDelete,
  revealOnHover = false,
}: ApiKeyActionsMenuProps) => {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="API key actions"
            className={cn(
              'text-muted-foreground hover:text-foreground data-popup-open:bg-muted data-popup-open:text-foreground',
              revealOnHover &&
                'opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100 focus-visible:opacity-100 data-popup-open:opacity-100'
            )}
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

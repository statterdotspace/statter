import { MoreHorizontal, Pencil, Trash } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@statter/ui/components/dropdown-menu';
import { cn } from '@/shared/lib/utils';

interface MonitorActionsMenuProps {
  onEdit: () => void;
  onDelete: () => void;
  /**
   * Hide the trigger until the surrounding `group/row` is hovered or focused.
   * It stays visible while its menu is open.
   */
  revealOnHover?: boolean;
  className?: string;
}

const MonitorActionsMenu = ({
  onEdit,
  onDelete,
  revealOnHover = false,
  className,
}: MonitorActionsMenuProps) => {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Monitor actions"
            className={cn(
              'text-muted-foreground hover:text-foreground data-popup-open:bg-muted data-popup-open:text-foreground',
              revealOnHover &&
                'opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100 focus-visible:opacity-100 data-popup-open:opacity-100',
              className
            )}
          />
        }
      >
        <MoreHorizontal className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuItem onClick={onEdit}>
          <Pencil className="size-3.5" />
          Edit monitor
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onClick={onDelete}>
          <Trash className="size-3.5" />
          Delete monitor
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export { MonitorActionsMenu };

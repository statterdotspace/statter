import { EllipsisVertical, Pencil, Trash } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@statter/ui/components/dropdown-menu';

interface MaintenanceWindowActionsMenuProps {
  isDeleting: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

const MaintenanceWindowActionsMenu = ({
  isDeleting,
  onEdit,
  onDelete,
}: MaintenanceWindowActionsMenuProps) => (
  <DropdownMenu>
    <DropdownMenuTrigger
      render={
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Maintenance window actions"
          className="rounded-xl border border-transparent text-muted-foreground hover:border-border"
        />
      }
    >
      <EllipsisVertical className="size-4" />
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-40">
      <DropdownMenuItem onClick={onEdit}>
        <Pencil className="size-3.5" />
        Edit window
      </DropdownMenuItem>
      <DropdownMenuItem variant="destructive" disabled={isDeleting} onClick={onDelete}>
        <Trash className="size-3.5" />
        Delete window
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
);

export { MaintenanceWindowActionsMenu };

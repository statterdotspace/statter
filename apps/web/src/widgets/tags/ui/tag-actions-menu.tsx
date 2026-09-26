import { EllipsisVertical, Pencil, Trash } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@statter/ui/components/dropdown-menu';

interface TagActionsMenuProps {
  onEdit: () => void;
  onDelete: () => void;
}

const TagActionsMenu = ({ onEdit, onDelete }: TagActionsMenuProps) => {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Tag actions"
            className="rounded-xl border border-transparent text-neutral-600 hover:border-neutral-200"
          />
        }
      >
        <EllipsisVertical className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-36">
        <DropdownMenuItem onClick={onEdit}>
          <Pencil className="size-3.5" />
          Edit tag
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onClick={onDelete}>
          <Trash className="size-3.5" />
          Delete tag
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export { TagActionsMenu };

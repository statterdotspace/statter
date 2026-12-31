'use client';

import type { StatusPageComponent, StatusPageGroup } from '@/entities/status-page';
import { cn } from '@/shared/lib/utils';
import { useSortable } from '@dnd-kit/react/sortable';
import { Button } from '@statter/ui/components/button';
import { GripVertical, Trash2 } from 'lucide-react';
import { ComponentDropArea } from './component-drop-area';

interface SortableGroupProps {
  group: StatusPageGroup;
  index: number;
  componentIds: string[];
  componentsById: Map<string, StatusPageComponent>;
  onRemoveGroup: () => void;
  onRemoveComponent: (componentId: string) => void;
}

const SortableGroup = ({
  group,
  index,
  componentIds,
  componentsById,
  onRemoveGroup,
  onRemoveComponent,
}: SortableGroupProps) => {
  // The group is both a sortable (for reordering groups) and — because it also
  // accepts `component` — the drop target for its own component list. Reusing
  // the group's own droppable (id === group.id, a `columns` key) is what lets a
  // component be dropped into an EMPTY group: `move()` resolves the target
  // column from `target.id`, and an empty column has no item to hover instead.
  // Low priority means an item inside the group still wins when the group has
  // any, so precise positioning keeps working.
  const { ref, handleRef, isDragging, isDropTarget } = useSortable({
    id: group.id,
    index,
    type: 'group',
    accept: ['group', 'component'],
  });

  return (
    <div
      ref={ref}
      className={cn(
        'rounded-lg border border-border bg-background transition-shadow',
        isDragging && 'opacity-60 shadow-md',
        isDropTarget && 'ring-primary/40 ring-2'
      )}
    >
      <div className="flex h-10 items-center justify-between gap-2 border-b border-border pr-1.5 pl-3">
        <div className="flex min-w-0 items-center gap-2">
          <button
            ref={handleRef}
            type="button"
            className="text-muted-foreground hover:text-foreground cursor-grab"
            aria-label={`Reorder ${group.name}`}
          >
            <GripVertical className="size-4" />
          </button>
          <span className="truncate text-sm font-medium">{group.name}</span>
          <span className="text-xs text-muted-foreground tabular-nums">{componentIds.length}</span>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          className="text-destructive"
          onClick={onRemoveGroup}
          aria-label={`Delete ${group.name}`}
        >
          <Trash2 className="size-4" />
        </Button>
      </div>

      <ComponentDropArea
        groupId={group.id}
        componentIds={componentIds}
        componentsById={componentsById}
        onRemoveComponent={onRemoveComponent}
      />
    </div>
  );
};

export { SortableGroup };

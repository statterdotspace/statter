'use client';

import type { StatusPageComponent } from '@/entities/status-page';
import { cn } from '@/shared/lib/utils';
import { useSortable } from '@dnd-kit/react/sortable';
import { Button } from '@statter/ui/components/button';
import { GripVertical, Trash2 } from 'lucide-react';

interface SortableComponentRowProps {
  component: StatusPageComponent;
  index: number;
  groupId: string;
  onRemove: () => void;
}

const SortableComponentRow = ({
  component,
  index,
  groupId,
  onRemove,
}: SortableComponentRowProps) => {
  const { ref, handleRef, isDragging } = useSortable({
    id: component.id,
    index,
    group: groupId,
    type: 'component',
    accept: ['component'],
  });

  return (
    <li
      ref={ref}
      className={cn(
        'group/component flex h-10 items-center justify-between gap-2 rounded-md bg-background pr-0.5 pl-2 transition-colors hover:bg-muted/40',
        isDragging && 'opacity-60 shadow-md ring-1 ring-border'
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        <button
          ref={handleRef}
          type="button"
          className="text-muted-foreground hover:text-foreground cursor-grab"
          aria-label={`Reorder ${component.name}`}
        >
          <GripVertical className="size-4" />
        </button>
        <div className="flex min-w-0 items-baseline gap-2">
          <p className="truncate text-sm text-foreground">{component.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {component.monitorId ? 'Linked to a monitor' : 'Informational only'}
            {component.isVisible ? '' : ' · hidden'}
          </p>
        </div>
      </div>

      <Button
        variant="ghost"
        size="icon-sm"
        className="text-destructive"
        onClick={onRemove}
        aria-label={`Delete ${component.name}`}
      >
        <Trash2 className="size-4" />
      </Button>
    </li>
  );
};

export { SortableComponentRow };

'use client';

import type { StatusPageComponent } from '@/entities/status-page';
import { cn } from '@/shared/lib/utils';
import { useDroppable } from '@dnd-kit/react';
import { ComponentDropArea } from './component-drop-area';

interface DropColumnProps {
  id: string;
  title: string;
  description: string;
  componentIds: string[];
  componentsById: Map<string, StatusPageComponent>;
  onRemoveComponent: (componentId: string) => void;
}

const DropColumn = ({
  id,
  title,
  description,
  componentIds,
  componentsById,
  onRemoveComponent,
}: DropColumnProps) => {
  // The ungrouped column is not sortable, so it needs its own droppable to be a
  // drop target while empty. Its id is the `columns` key (UNGROUPED), which is
  // how `move()` resolves the target column from `target.id`.
  const { ref, isDropTarget } = useDroppable({
    id,
    type: 'column',
    accept: 'component',
  });

  return (
    <div
      ref={ref}
      className={cn(
        'bg-muted/30 rounded-xl border border-dashed transition-colors',
        isDropTarget && 'border-primary bg-primary/5'
      )}
    >
      <div className="border-b px-3 py-2">
        <p className="text-sm font-medium">{title}</p>
        <p className="text-muted-foreground text-xs">{description}</p>
      </div>
      <ComponentDropArea
        groupId={id}
        componentIds={componentIds}
        componentsById={componentsById}
        onRemoveComponent={onRemoveComponent}
      />
    </div>
  );
};

export { DropColumn };

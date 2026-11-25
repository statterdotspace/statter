'use client';

import type { StatusPageComponent } from '@/entities/status-page';
import { SortableComponentRow } from './sortable-component-row';

interface ComponentDropAreaProps {
  groupId: string;
  componentIds: string[];
  componentsById: Map<string, StatusPageComponent>;
  onRemoveComponent: (componentId: string) => void;
}

const ComponentDropArea = ({
  groupId,
  componentIds,
  componentsById,
  onRemoveComponent,
}: ComponentDropAreaProps) => (
  <ul className="flex min-h-14 flex-col gap-1 p-2">
    {componentIds.length === 0 ? (
      <li className="text-muted-foreground flex min-h-[3.375rem] items-center justify-center rounded-lg border border-dashed px-3 py-2 text-xs">
        Drop components here to add them to this group.
      </li>
    ) : (
      componentIds.map((componentId, index) => {
        const component = componentsById.get(componentId);
        if (!component) return null;

        return (
          <SortableComponentRow
            key={componentId}
            component={component}
            index={index}
            groupId={groupId}
            onRemove={() => onRemoveComponent(componentId)}
          />
        );
      })
    )}
  </ul>
);

export { ComponentDropArea };

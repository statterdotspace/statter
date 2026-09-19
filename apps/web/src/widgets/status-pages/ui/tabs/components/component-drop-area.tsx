'use client';

import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@statter/ui/components/empty';

import { Boxes } from 'lucide-react';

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
      <li>
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Boxes className="size-5" />
            </EmptyMedia>
            <EmptyTitle>No components yet</EmptyTitle>
            <EmptyDescription>Drop components here to add them to this group.</EmptyDescription>
          </EmptyHeader>
        </Empty>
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

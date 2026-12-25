'use client';

import type { StatusPageGroup } from '@/entities/status-page';
import { UNGROUPED, useStatusPageCapabilities, useStatusPageLayout } from '@/features/status-page';
import { DragDropProvider } from '@dnd-kit/react';
import { Button } from '@statter/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@statter/ui/components/empty';
import { Skeleton } from '@statter/ui/components/skeleton';
import { Boxes, Layers, Plus } from 'lucide-react';
import { useState } from 'react';
import { AddComponentDialog } from '../dialogs/add-component-dialog';
import { AddGroupDialog } from '../dialogs/add-group-dialog';
import { SortableGroup } from './components/sortable-group';
import { DropColumn } from './components/drop-column';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';

interface ComponentsTabProps {
  statusPageId: string;
}

/**
 * Drag-and-drop editor for the page's component tree.
 *
 * Groups and components are separate sortable types so a component can be
 * dropped into any group while groups only reorder among themselves.
 */
const ComponentsTab = ({ statusPageId }: ComponentsTabProps) => {
  const layout = useStatusPageLayout(statusPageId);
  const { capabilities } = useStatusPageCapabilities();
  const [isAddComponentOpen, setIsAddComponentOpen] = useState(false);
  const [isAddGroupOpen, setIsAddGroupOpen] = useState(false);

  if (layout.isLoading) {
    return <Skeleton className="h-64 w-full rounded-xl" />;
  }

  const ungrouped = layout.columns[UNGROUPED] ?? [];
  const hasAnything = layout.groupOrder.length > 0 || ungrouped.length > 0;

  return (
    <div className="flex max-w-3xl mx-auto flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="font-medium">Components</h4>
          <p className="text-muted-foreground text-xs">
            Drag to reorder, or drop a component onto a group. Changes save automatically.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="gap-2"
            onClick={() => setIsAddGroupOpen(true)}
            disabled={!capabilities?.componentGroups}
            title={capabilities?.componentGroups ? undefined : 'Component groups start on Premium'}
          >
            <Layers className="size-4" />
            Add group
          </Button>
          <Button className="gap-2" onClick={() => setIsAddComponentOpen(true)}>
            <Plus className="size-4" />
            Add component
          </Button>
        </div>
      </div>

      {!hasAnything ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia>
              <EmptyIllustration icon={Boxes} />
            </EmptyMedia>
            <EmptyTitle>No components yet</EmptyTitle>
            <EmptyDescription>
              Add a component for each service your customers care about, and point it at the
              monitor that already watches it.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <DragDropProvider
          onDragStart={layout.handleDragStart}
          onDragOver={layout.handleDragOver}
          onDragEnd={layout.handleDragEnd}
        >
          <div className="flex flex-col gap-3">
            {layout.groupOrder.map((groupId, index) => {
              const group = layout.groupsById.get(groupId);
              if (!group) return null;

              return (
                <SortableGroup
                  key={groupId}
                  group={group}
                  index={index}
                  componentIds={layout.columns[groupId] ?? []}
                  componentsById={layout.componentsById}
                  onRemoveGroup={() => layout.removeGroup(groupId)}
                  onRemoveComponent={layout.removeComponent}
                />
              );
            })}

            <DropColumn
              id={UNGROUPED}
              title="Ungrouped"
              description="Shown at the top level of the page."
              componentIds={ungrouped}
              componentsById={layout.componentsById}
              onRemoveComponent={layout.removeComponent}
            />
          </div>
        </DragDropProvider>
      )}

      <AddComponentDialog
        open={isAddComponentOpen}
        onOpenChange={setIsAddComponentOpen}
        monitors={layout.monitors}
        groups={
          layout.groupOrder
            .map((id) => layout.groupsById.get(id))
            .filter(Boolean) as StatusPageGroup[]
        }
        onCreate={layout.createComponent}
      />

      <AddGroupDialog
        open={isAddGroupOpen}
        onOpenChange={setIsAddGroupOpen}
        onCreate={layout.createGroup}
      />
    </div>
  );
};

export { ComponentsTab };

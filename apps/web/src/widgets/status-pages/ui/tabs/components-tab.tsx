'use client';

import type { StatusPageGroup } from '@/entities/status-page';
import { UNGROUPED, useStatusPageCapabilities, useStatusPageLayout } from '@/features/status-page';
import { DragDropProvider } from '@dnd-kit/react';
import { Button } from '@statter/ui/components/button';
import { Skeleton } from '@statter/ui/components/skeleton';
import { Boxes, Layers, Plus } from 'lucide-react';
import { useState } from 'react';
import { AddComponentDialog } from '../dialogs/add-component-dialog';
import { AddGroupDialog } from '../dialogs/add-group-dialog';
import { SortableGroup } from './components/sortable-group';
import { DropColumn } from './components/drop-column';
import { SectionEmpty } from '@/shared/ui/section-empty';
import { SettingsSection } from '@/shared/ui/settings-layout';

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
    return (
      <div className="flex max-w-3xl flex-col gap-4">
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-3 w-72" />
        </div>
        {[3, 2].map((rows, index) => (
          <div key={index} className="rounded-lg border border-border">
            <div className="flex h-10 items-center gap-2 border-b border-border px-3">
              <Skeleton className="h-3.5 w-32" />
            </div>
            <div className="space-y-1 p-1">
              {Array.from({ length: rows }, (_, row) => (
                <div key={row} className="flex h-10 items-center gap-2 px-2">
                  <Skeleton className="size-4" />
                  <Skeleton className="h-3.5 w-40" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  const ungrouped = layout.columns[UNGROUPED] ?? [];
  const hasAnything = layout.groupOrder.length > 0 || ungrouped.length > 0;

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <SettingsSection
        flush
        title="Components"
        description="Drag to reorder, or drop a component onto a group. Changes save automatically."
        action={
          <>
            <Button
              variant="outline"
              className="gap-2"
              onClick={() => setIsAddGroupOpen(true)}
              disabled={!capabilities?.componentGroups}
              title={
                capabilities?.componentGroups ? undefined : 'Component groups start on Premium'
              }
            >
              <Layers className="size-4" />
              Add group
            </Button>
            <Button className="gap-2" onClick={() => setIsAddComponentOpen(true)}>
              <Plus className="size-4" />
              Add component
            </Button>
          </>
        }
      />

      {!hasAnything ? (
        <SectionEmpty
          icon={Boxes}
          title="No components yet"
          description="Add a component for each service your customers care about, and point it at the monitor that already watches it."
        />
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

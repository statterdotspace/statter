'use client';

import { move } from '@dnd-kit/helpers';
import type { DragDropProvider } from '@dnd-kit/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ComponentProps } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { statusPageKeys } from '@/entities/status-page';
import type {
  ReorderLayoutPayload,
  StatusPageComponent,
  StatusPageGroup,
  StatusPageLayoutTree,
} from '@/entities/status-page';
import { getErrorMessage, monitorApi, statusPageApi } from '@/shared/api';

/** Column key for components that sit outside every group. */
export const UNGROUPED = '__ungrouped__';

type DragProviderProps = ComponentProps<typeof DragDropProvider>;
type DragOverHandler = NonNullable<DragProviderProps['onDragOver']>;
type DragEndHandler = NonNullable<DragProviderProps['onDragEnd']>;

/** groupId (or UNGROUPED) → ordered component ids. */
type Columns = Record<string, string[]>;

const buildColumns = (tree: StatusPageLayoutTree): Columns => {
  const columns: Columns = { [UNGROUPED]: [] };

  for (const group of [...tree.groups].sort((a, b) => a.position - b.position)) {
    columns[group.id] = [];
  }

  for (const component of [...tree.components].sort((a, b) => a.position - b.position)) {
    const key = component.groupId && columns[component.groupId] ? component.groupId : UNGROUPED;
    columns[key].push(component.id);
  }
  return columns;
};

const buildGroupOrder = (tree: StatusPageLayoutTree): string[] =>
  [...tree.groups].sort((a, b) => a.position - b.position).map((group) => group.id);

/** Flattens the local arrangement into the payload the reorder endpoint takes. */
const toReorderPayload = (columns: Columns, groupOrder: string[]): ReorderLayoutPayload => ({
  groups: groupOrder.map((id, position) => ({ id, position })),
  components: Object.entries(columns).flatMap(([columnId, componentIds]) =>
    componentIds.map((id, position) => ({
      id,
      groupId: columnId === UNGROUPED ? null : columnId,
      position,
    }))
  ),
});

/**
 * Drives the components tab: loads the layout, holds the arrangement being
 * dragged, and persists it once the drag settles.
 *
 * The dragged arrangement lives in local state so the list re-renders at 60fps
 * without waiting for the server; the query is only re-read after a successful
 * save, and re-syncing is suppressed while a drag is in flight so an in-flight
 * refetch cannot snap items back under the cursor.
 */
export const useStatusPageLayout = (statusPageId: string) => {
  const queryClient = useQueryClient();
  const [columns, setColumns] = useState<Columns>({ [UNGROUPED]: [] });
  const [groupOrder, setGroupOrder] = useState<string[]>([]);
  const isDraggingRef = useRef(false);

  const layoutQuery = useQuery({
    queryKey: statusPageKeys.layout(statusPageId),
    queryFn: () => statusPageApi.getLayout(statusPageId),
  });

  const monitorsQuery = useQuery({
    queryKey: ['monitors', 'for-status-page', statusPageId],
    queryFn: () => monitorApi.list({ page: 1, perPage: 100 }),
  });

  useEffect(() => {
    if (!layoutQuery.data || isDraggingRef.current) return;
    setColumns(buildColumns(layoutQuery.data));
    setGroupOrder(buildGroupOrder(layoutQuery.data));
  }, [layoutQuery.data]);

  const reorderMutation = useMutation({
    mutationFn: (payload: ReorderLayoutPayload) =>
      statusPageApi.reorderLayout(statusPageId, payload),
    onSuccess: (tree) => {
      queryClient.setQueryData(statusPageKeys.layout(statusPageId), tree);
    },
    onError: async (error) => {
      toast.error(getErrorMessage(error));
      // The optimistic arrangement is no longer trustworthy — re-read it.
      await queryClient.invalidateQueries({
        queryKey: statusPageKeys.layout(statusPageId),
      });
    },
  });

  const invalidateLayout = () =>
    queryClient.invalidateQueries({ queryKey: statusPageKeys.layout(statusPageId) });

  const componentMutations = {
    create: useMutation({
      mutationFn: (payload: Parameters<typeof statusPageApi.createComponent>[1]) =>
        statusPageApi.createComponent(statusPageId, payload),
      onSuccess: async () => {
        toast.success('Component added');
        await invalidateLayout();
      },
      onError: (error) => toast.error(getErrorMessage(error)),
    }),
    update: useMutation({
      mutationFn: ({
        componentId,
        payload,
      }: {
        componentId: string;
        payload: Parameters<typeof statusPageApi.updateComponent>[2];
      }) => statusPageApi.updateComponent(statusPageId, componentId, payload),
      onSuccess: async () => {
        toast.success('Component updated');
        await invalidateLayout();
      },
      onError: (error) => toast.error(getErrorMessage(error)),
    }),
    remove: useMutation({
      mutationFn: (componentId: string) => statusPageApi.removeComponent(statusPageId, componentId),
      onSuccess: async () => {
        toast.success('Component removed');
        await invalidateLayout();
      },
      onError: (error) => toast.error(getErrorMessage(error)),
    }),
  };

  const groupMutations = {
    create: useMutation({
      mutationFn: (payload: Parameters<typeof statusPageApi.createGroup>[1]) =>
        statusPageApi.createGroup(statusPageId, payload),
      onSuccess: async () => {
        toast.success('Group added');
        await invalidateLayout();
      },
      onError: (error) => toast.error(getErrorMessage(error)),
    }),
    update: useMutation({
      mutationFn: ({
        groupId,
        payload,
      }: {
        groupId: string;
        payload: Parameters<typeof statusPageApi.updateGroup>[2];
      }) => statusPageApi.updateGroup(statusPageId, groupId, payload),
      onSuccess: async () => {
        toast.success('Group updated');
        await invalidateLayout();
      },
      onError: (error) => toast.error(getErrorMessage(error)),
    }),
    remove: useMutation({
      mutationFn: (groupId: string) => statusPageApi.removeGroup(statusPageId, groupId),
      onSuccess: async () => {
        toast.success('Group removed — its components moved to the top level');
        await invalidateLayout();
      },
      onError: (error) => toast.error(getErrorMessage(error)),
    }),
  };

  const componentsById = useMemo(() => {
    const entries = (layoutQuery.data?.components ?? []).map(
      (component) => [component.id, component] as const
    );
    return new Map<string, StatusPageComponent>(entries);
  }, [layoutQuery.data]);

  const groupsById = useMemo(() => {
    const entries = (layoutQuery.data?.groups ?? []).map((group) => [group.id, group] as const);
    return new Map<string, StatusPageGroup>(entries);
  }, [layoutQuery.data]);

  // --- drag handlers --------------------------------------------------------

  const handleDragStart = () => {
    isDraggingRef.current = true;
  };

  /**
   * dnd-kit reports every hover, so the arrangement is recomputed here and the
   * drop only has to persist what is already on screen.
   */
  const handleDragOver: DragOverHandler = (event) => {
    // Groups reorder among themselves; everything else is a component move,
    // which may also change which group the component belongs to.
    if (event.operation.source?.type === 'group') {
      setGroupOrder((current) => move(current, event));
      return;
    }

    setColumns((current) => move(current, event));
  };

  const handleDragEnd: DragEndHandler = (event) => {
    isDraggingRef.current = false;
    if (event.canceled) {
      if (layoutQuery.data) {
        setColumns(buildColumns(layoutQuery.data));
        setGroupOrder(buildGroupOrder(layoutQuery.data));
      }
      return;
    }

    reorderMutation.mutate(toReorderPayload(columns, groupOrder));
  };

  return {
    columns,
    groupOrder,
    componentsById,
    groupsById,
    monitors: monitorsQuery.data?.data ?? [],
    isLoading: layoutQuery.isLoading,
    isSavingOrder: reorderMutation.isPending,
    handleDragStart,
    handleDragOver,
    handleDragEnd,
    createComponent: componentMutations.create.mutateAsync,
    updateComponent: componentMutations.update.mutateAsync,
    removeComponent: componentMutations.remove.mutate,
    createGroup: groupMutations.create.mutateAsync,
    updateGroup: groupMutations.update.mutateAsync,
    removeGroup: groupMutations.remove.mutate,
    isMutating:
      componentMutations.create.isPending ||
      componentMutations.update.isPending ||
      groupMutations.create.isPending ||
      groupMutations.update.isPending,
  };
};

'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  CreateMonitorDialog,
  DeleteMonitorDialog,
  EditMonitorDialog,
  useDeleteMonitor,
  useMonitorSelection,
} from '@/features/monitor';
import type { Monitor, Tag } from '@/entities';
import { tagKeys } from '@/entities/tag';
import { useMonitors } from '@/entities/monitor';
import type { MonitorListQuery } from '@/entities/monitor';
import { tagApi } from '@/shared/api';
import { Button } from '@statter/ui/components/button';
import { ListFooterBar } from '@/shared/ui/list-footer-bar';
import {
  PageContainer,
  PageContent,
  PageDescription,
  PageHeader,
  PageTitle,
} from '@/shared/ui/page-wrapper';
import { MonitorFilters, MonitorList, useMonitorsDisplay } from '@/widgets/monitors';

const MonitorsPageClient = () => {
  const params = useParams<{ workspaceSlug: string }>();
  const workspaceSlug = params.workspaceSlug;
  const [createOpen, setCreateOpen] = useState(false);
  const [editMonitorId, setEditMonitorId] = useState<string | null>(null);
  const monitorsDisplay = useMonitorsDisplay();
  const { display } = monitorsDisplay;
  const {
    page,
    perPage,
    setPage,
    listQuery,
    hasFilters,
    search,
    setSearch,
    tagId,
    setTagId,
    status,
    setStatus,
    type,
    setType,
    region,
    setRegion,
  } = useMonitors({
    sortBy: display.sortBy as NonNullable<MonitorListQuery['sortBy']>,
    sortOrder: display.sortOrder,
  });
  const monitors = listQuery.data?.data ?? [];

  const tagsQuery = useQuery({
    queryKey: tagKeys.list(),
    queryFn: () => tagApi.list(),
  });
  const tags: Tag[] = tagsQuery.data ?? [];

  const deleteMonitor = useDeleteMonitor();
  const monitorSelection = useMonitorSelection({ monitors });

  const handleEdit = (monitor: Monitor) => {
    setEditMonitorId(monitor.id);
  };

  return (
    <PageContainer>
      <PageHeader>
        <div className="flex min-w-0 items-baseline gap-2">
          <PageTitle>Monitors</PageTitle>
          {listQuery.data?.meta ? (
            <span className="text-sm text-muted-foreground tabular-nums">
              {listQuery.data.meta.total}
            </span>
          ) : null}
        </div>
        <Button size="lg" className="gap-2" onClick={() => setCreateOpen(true)}>
          <Plus className="size-3.5" />
          Add monitor
        </Button>
      </PageHeader>
      <PageContent className="flex flex-col gap-3">
        <PageDescription className="text-xs text-muted-foreground">
          The endpoints Statter checks on a schedule, from every region you enable, and the state
          each one is in right now.
        </PageDescription>

        <CreateMonitorDialog open={createOpen} onOpenChange={setCreateOpen} />
        <EditMonitorDialog
          monitorId={editMonitorId}
          onOpenChange={(open) => !open && setEditMonitorId(null)}
        />

        <DeleteMonitorDialog
          isOpen={deleteMonitor.isOpen}
          monitor={deleteMonitor.monitor}
          onOpenChange={deleteMonitor.handleOpenChange}
          onConfirm={deleteMonitor.handleConfirm}
          isSubmitting={deleteMonitor.isSubmitting}
        />

        <DeleteMonitorDialog
          isOpen={monitorSelection.isBulkDeleteDialogOpen}
          monitor={null}
          selectedCount={monitorSelection.selectedMonitorIds.size}
          onOpenChange={monitorSelection.setIsBulkDeleteDialogOpen}
          onConfirm={monitorSelection.handleBulkDeleteConfirm}
          isSubmitting={monitorSelection.isDeletingSelection}
        />

        <MonitorFilters
          search={search}
          onSearchChange={setSearch}
          tags={tags}
          tagsLoading={tagsQuery.isLoading}
          tagId={tagId}
          onTagChange={setTagId}
          status={status}
          onStatusChange={setStatus}
          type={type}
          onTypeChange={setType}
          region={region}
          onRegionChange={setRegion}
          sortBy={display.sortBy as NonNullable<MonitorListQuery['sortBy']>}
          sortOrder={display.sortOrder}
          onSortChange={(nextSortBy, nextSortOrder) =>
            monitorsDisplay.setSort(nextSortBy, nextSortOrder)
          }
          viewMode={display.viewMode}
          onViewModeChange={monitorsDisplay.setViewMode}
          displayProperties={display.displayProperties}
          onDisplayPropertiesChange={monitorsDisplay.setDisplayProperties}
        />

        <MonitorList
          hasFilters={hasFilters}
          isLoading={listQuery.isLoading}
          monitors={monitors}
          workspaceSlug={workspaceSlug}
          viewMode={display.viewMode}
          displayProperties={display.displayProperties}
          selectedMonitorIds={monitorSelection.selectedMonitorIds}
          onToggleSelect={monitorSelection.handleToggleSelection}
          onEdit={handleEdit}
          onDelete={deleteMonitor.openForDelete}
          onCreate={() => setCreateOpen(true)}
        />

        {listQuery.data?.meta ? (
          <ListFooterBar
            selectedCount={monitorSelection.selectedMonitorIds.size}
            itemLabel="monitors"
            isDeletingSelection={monitorSelection.isDeletingSelection}
            onClearSelection={monitorSelection.clearSelection}
            onDeleteSelected={monitorSelection.handleDeleteSelected}
            page={page}
            perPage={perPage}
            total={listQuery.data.meta.total}
            totalPages={listQuery.data.meta.totalPages}
            onPageChange={setPage}
          />
        ) : null}
      </PageContent>
    </PageContainer>
  );
};

export { MonitorsPageClient };

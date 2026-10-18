'use client';

import Link from 'next/link';
import { Plus } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  DeleteMonitorDialog,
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
import { PageContainer, PageContent, PageHeader, PageTitle } from '@/shared/ui/page-wrapper';
import { MonitorFilters, MonitorList, useMonitorsDisplay } from '@/widgets/monitors';

const MonitorsPageClient = () => {
  const params = useParams<{ workspaceSlug: string }>();
  const router = useRouter();
  const workspaceSlug = params.workspaceSlug;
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
    router.push(`/${workspaceSlug}/monitors/${monitor.id}/edit`);
  };

  return (
    <PageContainer>
      <PageHeader>
        <PageTitle>Monitors</PageTitle>
        <Button
          size="lg"
          className="gap-2"
          nativeButton={false}
          render={<Link href={`/${workspaceSlug}/monitors/create`} />}
        >
          <Plus className="size-4" />
          Add monitor
        </Button>
      </PageHeader>
      <PageContent className="flex flex-col gap-4">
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

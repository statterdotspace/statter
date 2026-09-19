'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  CreateMonitorDialog,
  DeleteMonitorDialog,
  EditMonitorDialog,
  useDeleteMonitor,
  useEditMonitor,
  useMonitorSelection,
} from '@/features/monitor';
import type { Project } from '@/entities';
import { useMonitors } from '@/entities/monitor';
import { projectApi } from '@/shared/api';
import { ListFooterBar } from '@/shared/ui/list-footer-bar';
import { PageContainer, PageContent, PageHeader, PageTitle } from '@/shared/ui/page-wrapper';
import { MonitorFilters, MonitorList } from '@/widgets/monitors';

const MonitorsPageClient = () => {
  const params = useParams<{ workspaceSlug: string }>();
  const workspaceSlug = params.workspaceSlug;
  const {
    page,
    perPage,
    setPage,
    listQuery,
    hasFilters,
    search,
    setSearch,
    projectId,
    setProjectId,
    status,
    setStatus,
    type,
    setType,
    region,
    setRegion,
    sortBy,
    setSortBy,
    sortOrder,
    setSortOrder,
  } = useMonitors();
  const monitors = listQuery.data?.data ?? [];

  const projectsQuery = useQuery({
    queryKey: ['projects', 'for-monitor-filters'],
    queryFn: () => projectApi.list({ page: 1, perPage: 100 }),
  });
  const projects: Project[] = projectsQuery.data?.data ?? [];

  const editMonitor = useEditMonitor();
  const deleteMonitor = useDeleteMonitor();
  const monitorSelection = useMonitorSelection({ monitors });

  return (
    <PageContainer>
      <PageHeader>
        <PageTitle>Monitors</PageTitle>
        <CreateMonitorDialog />
      </PageHeader>
      <PageContent className="flex flex-col gap-4">
        <EditMonitorDialog
          isOpen={editMonitor.isOpen}
          onOpenChange={editMonitor.handleOpenChange}
          form={editMonitor.form}
          onSubmit={editMonitor.handleSubmit}
          isSubmitting={editMonitor.isSubmitting}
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
          projects={projects}
          projectId={projectId}
          onProjectChange={setProjectId}
          status={status}
          onStatusChange={setStatus}
          type={type}
          onTypeChange={setType}
          region={region}
          onRegionChange={setRegion}
          sortBy={sortBy}
          onSortByChange={setSortBy}
          sortOrder={sortOrder}
          onSortOrderChange={setSortOrder}
        />

        <MonitorList
          hasFilters={hasFilters}
          isLoading={listQuery.isLoading}
          monitors={monitors}
          workspaceSlug={workspaceSlug}
          selectedMonitorIds={monitorSelection.selectedMonitorIds}
          onToggleSelect={monitorSelection.handleToggleSelection}
          onEdit={editMonitor.openForEdit}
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

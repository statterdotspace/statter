'use client';

import { useParams } from 'next/navigation';
import {
  DeleteProjectDialog,
  EditProjectDialog,
  useDeleteProject,
  useEditProject,
  useProjectSelection,
  CreateProjectDialog,
} from '@/features/project';
import { PageContainer, PageContent, PageHeader, PageTitle } from '@/shared/ui/page-wrapper';
import { ListFooterBar } from '@/shared/ui/list-footer-bar';
import { useProjects } from '@/entities/project';
import { ProjectFilters, ProjectList } from '@/widgets/projects';

const ProjectsPageClient = () => {
  const params = useParams<{ workspaceSlug: string }>();
  const workspaceSlug = params?.workspaceSlug;
  const {
    page,
    perPage,
    setPage,
    listQuery,
    hasFilters,
    search,
    setSearch,
    sortBy,
    setSortBy,
    sortOrder,
    setSortOrder,
  } = useProjects();
  const projects = listQuery.data?.data ?? [];

  const editProject = useEditProject();
  const deleteProject = useDeleteProject();
  const projectSelection = useProjectSelection({ projects });

  return (
    <PageContainer>
      <PageHeader>
        <PageTitle>Projects</PageTitle>
        <CreateProjectDialog />
      </PageHeader>
      <PageContent className="flex flex-col gap-4">
        <EditProjectDialog
          isOpen={editProject.isOpen}
          onOpenChange={editProject.handleOpenChange}
          form={editProject.form}
          onSubmit={editProject.handleSubmit}
          isSubmitting={editProject.isSubmitting}
        />

        <DeleteProjectDialog
          isOpen={deleteProject.isOpen}
          project={deleteProject.project}
          onOpenChange={deleteProject.handleOpenChange}
          onConfirm={deleteProject.handleConfirm}
          isSubmitting={deleteProject.isSubmitting}
        />

        <DeleteProjectDialog
          isOpen={projectSelection.isBulkDeleteDialogOpen}
          project={null}
          selectedCount={projectSelection.selectedProjectIds.size}
          onOpenChange={projectSelection.setIsBulkDeleteDialogOpen}
          onConfirm={projectSelection.handleBulkDeleteConfirm}
          isSubmitting={projectSelection.isDeletingSelection}
        />

        <ProjectFilters
          search={search}
          onSearchChange={setSearch}
          sortBy={sortBy}
          onSortByChange={setSortBy}
          sortOrder={sortOrder}
          onSortOrderChange={setSortOrder}
        />

        <ProjectList
          hasFilters={hasFilters}
          isLoading={listQuery.isLoading}
          projects={projects}
          meta={listQuery?.data?.meta}
          selectedProjectIds={projectSelection.selectedProjectIds}
          onToggleSelect={projectSelection.handleToggleSelection}
          getProjectHref={(project) =>
            workspaceSlug ? `/${workspaceSlug}/projects/${project.slug}` : undefined
          }
          onEdit={editProject.openForEdit}
          onDelete={deleteProject.openForDelete}
        />

        {listQuery.data?.meta ? (
          <ListFooterBar
            selectedCount={projectSelection.selectedProjectIds.size}
            itemLabel="projects"
            isDeletingSelection={projectSelection.isDeletingSelection}
            onClearSelection={projectSelection.clearSelection}
            onDeleteSelected={projectSelection.handleDeleteSelected}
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

export { ProjectsPageClient };

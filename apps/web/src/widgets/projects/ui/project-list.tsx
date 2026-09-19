import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@statter/ui/components/empty';
import { FolderOpen } from 'lucide-react';
import type { Project } from '@/entities';
import { Skeleton } from '@statter/ui/components/skeleton';
import { ProjectListItem } from './project-list-item';

interface ProjectListMeta {
  total: number;
  page: number;
  totalPages: number;
}

interface ProjectListProps {
  isLoading: boolean;
  hasFilters?: boolean;
  projects: Project[];
  meta?: ProjectListMeta;
  selectedProjectIds: ReadonlySet<string>;
  onToggleSelect: (projectId: string, checked: boolean) => void;
  getProjectHref: (project: Project) => string | undefined;
  onEdit: (project: Project) => void;
  onDelete: (project: Project) => void;
}

const ProjectList = ({
  isLoading,
  hasFilters = false,
  projects,
  meta,
  selectedProjectIds,
  onToggleSelect,
  getProjectHref,
  onEdit,
  onDelete,
}: ProjectListProps) => {
  return (
    <section className="space-y-3">
      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
      ) : (
        <>
          {projects.length === 0 ? (
            <Empty className="md:mt-20">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FolderOpen className="size-5" />
                </EmptyMedia>
                <EmptyTitle>{hasFilters ? 'No matching projects' : 'No projects yet'}</EmptyTitle>
                <EmptyDescription>
                  {hasFilters
                    ? 'Try another search or change your filters.'
                    : 'Create a project to organize your monitors.'}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="space-y-3">
              {projects.map((project) => (
                <ProjectListItem
                  key={project.id}
                  project={project}
                  projectHref={getProjectHref(project)}
                  isSelected={selectedProjectIds.has(project.id)}
                  onToggleSelect={onToggleSelect}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
};

export { ProjectList };

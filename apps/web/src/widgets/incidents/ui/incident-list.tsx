import { Bell, Clock, ShieldCheck, TriangleAlert } from 'lucide-react';
import type { Incident } from '@/entities/incident';
import type { ListViewMode } from '@/entities/workspace-preferences';
import { Skeleton } from '@statter/ui/components/skeleton';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@statter/ui/components/empty';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';
import { IncidentListItem } from './incident-list-item';
import { IncidentTable } from './incident-table';

interface IncidentListProps {
  isLoading: boolean;
  hasFilters?: boolean;
  incidents: Incident[];
  workspaceSlug: string;
  viewMode?: ListViewMode;
  displayProperties?: string[];
}

const IncidentListSkeleton = ({ viewMode }: { viewMode: ListViewMode }) =>
  viewMode === 'rows' ? (
    <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-background">
      {Array.from({ length: 8 }).map((_, index) => (
        <div key={index} className="flex h-10 items-center gap-3 px-3">
          <Skeleton className="size-3.5 rounded-sm" />
          <Skeleton className="h-3.5 w-36" />
          <Skeleton className="hidden h-3 w-48 sm:block" />
          <div className="ml-auto flex items-center gap-3">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-3 w-14" />
            <Skeleton className="hidden h-3 w-16 md:block" />
          </div>
        </div>
      ))}
    </div>
  ) : (
    <div className="space-y-3">
      {Array.from({ length: 6 }).map((_, index) => (
        <Skeleton key={index} className="h-22.5 rounded-xl" />
      ))}
    </div>
  );

const IncidentList = ({
  isLoading,
  hasFilters = false,
  incidents,
  workspaceSlug,
  viewMode = 'cards',
  displayProperties = [],
}: IncidentListProps) => {
  if (isLoading) {
    return <IncidentListSkeleton viewMode={viewMode} />;
  }

  if (incidents.length === 0) {
    return (
      <Empty className="md:mt-20">
        <EmptyHeader>
          <EmptyMedia>
            <EmptyIllustration icon={TriangleAlert} accents={[Bell, Clock, ShieldCheck]} />
          </EmptyMedia>
          <EmptyTitle>{hasFilters ? 'No matching incidents' : 'No incidents yet'}</EmptyTitle>
          <EmptyDescription>
            {hasFilters
              ? 'Try another search or change your filters.'
              : 'Incidents will appear here when a monitor detects an issue.'}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  if (viewMode === 'rows') {
    return (
      <IncidentTable
        incidents={incidents}
        workspaceSlug={workspaceSlug}
        displayProperties={displayProperties}
      />
    );
  }

  return (
    <div className="space-y-3">
      {incidents.map((incident) => (
        <IncidentListItem
          key={incident.id}
          incident={incident}
          workspaceSlug={workspaceSlug}
          displayProperties={displayProperties}
        />
      ))}
    </div>
  );
};

export { IncidentList };

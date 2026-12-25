import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@statter/ui/components/empty';
import { TriangleAlert, Bell, Clock, ShieldCheck } from 'lucide-react';
import type { Incident } from '@/entities/incident';
import type { ListViewMode } from '@/entities/workspace-preferences';
import { Skeleton } from '@statter/ui/components/skeleton';
import { IncidentListItem } from './incident-list-item';
import { IncidentTable } from './incident-table';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';

interface IncidentListProps {
  isLoading: boolean;
  hasFilters?: boolean;
  incidents: Incident[];
  workspaceSlug: string;
  viewMode?: ListViewMode;
  displayProperties?: string[];
}

const IncidentList = ({
  isLoading,
  hasFilters = false,
  incidents,
  workspaceSlug,
  viewMode = 'cards',
  displayProperties = [],
}: IncidentListProps) => {
  return (
    <section className="space-y-3">
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-22.5 rounded-2xl" />
          ))}
        </div>
      ) : (
        <>
          {incidents.length === 0 ? (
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
          ) : viewMode === 'rows' ? (
            <IncidentTable
              incidents={incidents}
              workspaceSlug={workspaceSlug}
              displayProperties={displayProperties}
            />
          ) : (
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
          )}
        </>
      )}
    </section>
  );
};

export { IncidentList };

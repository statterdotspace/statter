import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@statter/ui/components/empty';
import { TriangleAlert, Bell, Clock, Check } from 'lucide-react';
import type { Incident } from '@/entities/incident';
import { Skeleton } from '@statter/ui/components/skeleton';
import { IncidentListItem } from './incident-list-item';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';

interface IncidentListProps {
  isLoading: boolean;
  hasFilters?: boolean;
  incidents: Incident[];
  workspaceSlug: string;
}

const IncidentList = ({
  isLoading,
  hasFilters = false,
  incidents,
  workspaceSlug,
}: IncidentListProps) => {
  return (
    <section className="space-y-3">
      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-32 rounded-2xl" />
          <Skeleton className="h-32 rounded-2xl" />
          <Skeleton className="h-32 rounded-2xl" />
        </div>
      ) : (
        <>
          {incidents.length === 0 ? (
            <Empty className="md:mt-20">
              <EmptyHeader>
                <EmptyMedia>
                  <EmptyIllustration icon={TriangleAlert} accents={[Bell, Clock, Check]} />
                </EmptyMedia>
                <EmptyTitle>{hasFilters ? 'No matching incidents' : 'No incidents yet'}</EmptyTitle>
                <EmptyDescription>
                  {hasFilters
                    ? 'Try another search or change your filters.'
                    : 'Incidents will appear here when a monitor detects an issue.'}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="space-y-3">
              {incidents.map((incident) => (
                <IncidentListItem
                  key={incident.id}
                  incident={incident}
                  workspaceSlug={workspaceSlug}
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

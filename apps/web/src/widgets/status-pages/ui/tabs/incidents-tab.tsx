'use client';

import {
  useIncidentPublishHandoff,
  useStatusPageIncidents,
  useStatusPageLayout,
} from '@/features/status-page';
import { Button } from '@statter/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@statter/ui/components/empty';
import { MegaphoneOff, Plus } from 'lucide-react';
import { Skeleton } from '@statter/ui/components/skeleton';
import { IncidentCard } from './incidents/incident-card';
import { CreateIncidentDialog } from './incidents/create-incident-dialog';
import { IncidentUpdateDialog } from './incidents/incident-update-dialog';
import { useIncidentFilters } from '../../model/use-incident-filters';
import { IncidentFilters } from './incidents/incident-filters';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';

interface IncidentsTabProps {
  statusPageId: string;
}

const IncidentsTab = ({ statusPageId }: IncidentsTabProps) => {
  const layout = useStatusPageLayout(statusPageId);

  const filters = useIncidentFilters();
  const { page, setPage, hasFilters } = filters;
  const incidents = useStatusPageIncidents(statusPageId, filters.query);

  const components = [...layout.componentsById.values()];

  // Opens the composer when an incident was sent here to be published.
  useIncidentPublishHandoff({
    statusPageId,
    components,
    incidents,
    isReady: !layout.isLoading,
  });

  return (
    <div className="flex flex-col max-w-3xl mx-auto gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="font-medium">Incidents</h4>
          <p className="text-muted-foreground text-xs">
            Publish an update at each stage. Subscribers hear about it as you post.
          </p>
        </div>
        <Button className="gap-2" onClick={() => incidents.handleCreateOpenChange(true)}>
          <Plus className="size-4" />
          Publish incident
        </Button>
      </div>

      <IncidentFilters filters={filters} />

      {incidents.isLoading ? (
        <Skeleton className="h-72 w-full rounded-xl" />
      ) : incidents.isError ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>Could not load incidents</EmptyTitle>
          </EmptyHeader>
          <Button variant="outline" onClick={() => incidents.retry()}>
            Try again
          </Button>
        </Empty>
      ) : incidents.incidents.length === 0 && !hasFilters && page === 1 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia>
              <EmptyIllustration icon={MegaphoneOff} />
            </EmptyMedia>
            <EmptyTitle>No incidents yet</EmptyTitle>
            <EmptyDescription>
              When something breaks, one incident here keeps answering the question so your
              engineers can stay on the fix.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : incidents.incidents.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>No matching incidents</EmptyTitle>
            <EmptyDescription>Try another search or change your filters.</EmptyDescription>
          </EmptyHeader>
          <Button variant="outline" size="sm" onClick={filters.clearFilters}>
            Clear filters
          </Button>
        </Empty>
      ) : (
        <div className="flex flex-col gap-5">
          {incidents.incidents.map((incident) => (
            <IncidentCard
              key={incident.id}
              incident={incident}
              onAddUpdate={() => incidents.openUpdate(incident)}
              onDelete={() => incidents.removeIncident(incident.id)}
            />
          ))}
        </div>
      )}

      {incidents.meta && !incidents.isError && (
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            {incidents.meta.total} incidents · Page {incidents.meta.page} of{' '}
            {incidents.meta.totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= incidents.meta.totalPages}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      <CreateIncidentDialog incidents={incidents} components={components} />

      <IncidentUpdateDialog incidents={incidents} components={components} />
    </div>
  );
};

export { IncidentsTab };

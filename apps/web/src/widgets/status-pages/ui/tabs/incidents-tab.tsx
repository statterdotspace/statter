'use client';

import {
  useIncidentPublishHandoff,
  useStatusPageIncidents,
  useStatusPageLayout,
} from '@/features/status-page';
import { Button } from '@statter/ui/components/button';
import { MegaphoneOff, Plus } from 'lucide-react';
import { Skeleton } from '@statter/ui/components/skeleton';
import { SectionEmpty } from '@/shared/ui/section-empty';
import { SettingsSection } from '@/shared/ui/settings-layout';
import { IncidentCard } from './incidents/incident-card';
import { CreateIncidentDialog } from './incidents/create-incident-dialog';
import { IncidentUpdateDialog } from './incidents/incident-update-dialog';
import { useIncidentFilters } from '../../model/use-incident-filters';
import { IncidentFilters } from './incidents/incident-filters';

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
    <div className="flex max-w-3xl flex-col gap-4">
      <SettingsSection
        flush
        title="Incidents"
        description="Publish an update at each stage. Subscribers hear about it as you post."
        action={
          <Button className="gap-2" onClick={() => incidents.handleCreateOpenChange(true)}>
            <Plus className="size-4" />
            Publish incident
          </Button>
        }
      >
        <IncidentFilters filters={filters} />
      </SettingsSection>

      {incidents.isLoading ? (
        <div className="flex flex-col gap-3">
          {[0, 1, 2].map((key) => (
            <div key={key} className="space-y-2 rounded-lg border border-border px-4 py-3">
              <div className="flex items-center gap-3">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-3.5 w-20" />
              </div>
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          ))}
        </div>
      ) : incidents.isError ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border px-4 py-6 text-center">
          <p className="text-sm font-medium text-foreground">Could not load incidents</p>
          <Button variant="outline" onClick={() => incidents.retry()}>
            Try again
          </Button>
        </div>
      ) : incidents.incidents.length === 0 && !hasFilters && page === 1 ? (
        <SectionEmpty
          icon={MegaphoneOff}
          title="No incidents yet"
          description="When something breaks, one incident here keeps answering the question so your engineers can stay on the fix."
        />
      ) : incidents.incidents.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border px-4 py-6 text-center">
          <div>
            <p className="text-sm font-medium text-foreground">No matching incidents</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Try another search or change your filters.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={filters.clearFilters}>
            Clear filters
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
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
          <span className="tabular-nums">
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

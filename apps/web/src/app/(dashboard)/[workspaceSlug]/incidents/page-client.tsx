'use client';

import { useParams } from 'next/navigation';
import { useIncidents } from '@/entities/incident';
import { ListFooterBar } from '@/shared/ui/list-footer-bar';
import {
  PageContainer,
  PageContent,
  PageDescription,
  PageHeader,
  PageTitle,
} from '@/shared/ui/page-wrapper';
import { IncidentFilters, IncidentList, useIncidentsDisplay } from '@/widgets/incidents';

const IncidentsPageClient = () => {
  const params = useParams<{ workspaceSlug: string }>();
  const workspaceSlug = params.workspaceSlug;
  const incidentsDisplay = useIncidentsDisplay();
  const { display } = incidentsDisplay;
  const {
    page,
    perPage,
    setPage,
    hasFilters,
    search,
    setSearch,
    status,
    setStatus,
    severity,
    setSeverity,
    acknowledged,
    setAcknowledged,
    listQuery,
  } = useIncidents({ sortOrder: display.sortOrder });
  const incidents = listQuery.data?.data ?? [];

  return (
    <PageContainer>
      <PageHeader>
        <div className="flex min-w-0 items-baseline gap-2">
          <PageTitle>Incidents</PageTitle>
          {listQuery.data?.meta ? (
            <span className="text-sm text-muted-foreground tabular-nums">
              {listQuery.data.meta.total}
            </span>
          ) : null}
        </div>
      </PageHeader>
      <PageContent className="flex flex-col gap-3">
        <PageDescription className="text-xs text-muted-foreground">
          Every outage Statter has opened, from the first failed check to the note that closed it.
        </PageDescription>

        <IncidentFilters
          search={search}
          onSearchChange={setSearch}
          status={status}
          onStatusChange={setStatus}
          severity={severity}
          onSeverityChange={setSeverity}
          acknowledged={acknowledged}
          onAcknowledgedChange={setAcknowledged}
          sortOrder={display.sortOrder}
          onSortOrderChange={(nextSortOrder) =>
            incidentsDisplay.setSort('startedAt', nextSortOrder)
          }
          viewMode={display.viewMode}
          onViewModeChange={incidentsDisplay.setViewMode}
          displayProperties={display.displayProperties}
          onDisplayPropertiesChange={incidentsDisplay.setDisplayProperties}
        />

        <IncidentList
          hasFilters={hasFilters}
          isLoading={listQuery.isLoading}
          incidents={incidents}
          workspaceSlug={workspaceSlug}
          viewMode={display.viewMode}
          displayProperties={display.displayProperties}
        />

        {listQuery.data?.meta ? (
          <ListFooterBar
            selectedCount={0}
            itemLabel="incidents"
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

export { IncidentsPageClient };

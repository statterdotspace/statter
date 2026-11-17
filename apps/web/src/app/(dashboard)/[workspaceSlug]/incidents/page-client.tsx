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
import { IncidentFilters, IncidentList } from '@/widgets/incidents';

const IncidentsPageClient = () => {
  const params = useParams<{ workspaceSlug: string }>();
  const workspaceSlug = params.workspaceSlug;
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
    sortOrder,
    setSortOrder,
    listQuery,
  } = useIncidents();
  const incidents = listQuery.data?.data ?? [];

  return (
    <PageContainer>
      <PageHeader>
        <PageTitle>Incidents</PageTitle>
      </PageHeader>
      <PageContent className="space-y-4">
        <PageDescription>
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
          sortOrder={sortOrder}
          onSortOrderChange={setSortOrder}
        />

        <IncidentList
          hasFilters={hasFilters}
          isLoading={listQuery.isLoading}
          incidents={incidents}
          workspaceSlug={workspaceSlug}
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

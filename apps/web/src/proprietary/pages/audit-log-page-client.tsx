// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { useAuditLogCapabilities } from '@/proprietary/entities/audit-log';
import { ExportAuditLogButton } from '@/proprietary/features/audit-log';
import { ListFooterBar } from '@/shared/ui/list-footer-bar';
import {
  PageContainer,
  PageContent,
  PageDescription,
  PageHeader,
  PageTitle,
} from '@/shared/ui/page-wrapper';
import {
  AuditLogDetailsSheet,
  AuditLogFilters,
  AuditLogLockedState,
  AuditLogTable,
  useAuditLogTable,
} from '@/proprietary/widgets/audit-log';

const AuditLogPageClient = () => {
  const capabilitiesQuery = useAuditLogCapabilities();
  const capabilities = capabilitiesQuery.data ?? null;
  const isEnabled = capabilities?.enabled ?? false;

  const table = useAuditLogTable(isEnabled);

  return (
    <PageContainer>
      <PageHeader>
        <PageTitle>Audit log</PageTitle>
        {isEnabled ? <ExportAuditLogButton filters={table.filters} /> : null}
      </PageHeader>
      <PageContent className="flex flex-col gap-3 pb-32">
        <PageDescription className="text-xs text-muted-foreground">
          Every membership, monitor, API key and workspace change in this workspace, newest first.
          {capabilities?.retentionDays ? ` Kept for ${capabilities.retentionDays} days.` : null}
        </PageDescription>

        {capabilitiesQuery.isLoading ? (
          <AuditLogTable
            entries={[]}
            isLoading
            sort={table.sort}
            onSortChange={table.toggleSort}
            onSelect={table.setSelected}
          />
        ) : isEnabled ? (
          <>
            <AuditLogFilters
              search={table.search}
              onSearchChange={table.setSearch}
              action={table.action}
              onActionChange={table.setAction}
              actionOptions={table.actionOptions}
              userId={table.userId}
              onUserIdChange={table.setUserId}
              userOptions={table.userOptions}
              range={table.range}
              onRangeChange={table.setRange}
            />
            <AuditLogTable
              entries={table.entries}
              isLoading={table.isLoading}
              sort={table.sort}
              onSortChange={table.toggleSort}
              onSelect={table.setSelected}
            />
            {table.meta ? (
              <ListFooterBar
                selectedCount={0}
                itemLabel="entries"
                page={table.page}
                perPage={table.perPage}
                total={table.meta.total}
                totalPages={table.meta.totalPages}
                onPageChange={table.setPage}
              />
            ) : null}
            <AuditLogDetailsSheet
              entry={table.selected}
              onOpenChange={(open) => {
                if (!open) table.setSelected(null);
              }}
            />
          </>
        ) : (
          <AuditLogLockedState />
        )}
      </PageContent>
    </PageContainer>
  );
};

export { AuditLogPageClient };

'use client';

import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@statter/ui/components/empty';

import { Activity, CalendarClock, CalendarDays } from 'lucide-react';

import {
  EditMaintenanceWindowDialog,
  useEditMaintenanceWindow,
} from '@/features/maintenance-window';
import { SearchFilters, createSortFilter, type SortOption } from '@/shared/ui/search-filters';
import { ListFooterBar } from '@/shared/ui/list-footer-bar';
import { Skeleton } from '@statter/ui/components/skeleton';
import {
  maintenanceWindowDateOptions,
  maintenanceWindowFilterOptions,
} from '@/entities/maintenance-window';
import type {
  MaintenanceWindowDatePreset,
  MaintenanceWindowSortField,
  MaintenanceWindowsFilter,
} from '@/entities/maintenance-window';
import { useMaintenanceWindowsList } from '../model/use-maintenance-windows-list';
import { MaintenanceWindowsListItem } from './maintenance-windows-list-item';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';

const sortOptions = [
  { sortBy: 'startsAt', sortOrder: 'DESC', label: 'Newest' },
  { sortBy: 'startsAt', sortOrder: 'ASC', label: 'Oldest' },
] as const satisfies readonly SortOption<MaintenanceWindowSortField>[];

export const MaintenanceWindowsList = () => {
  const list = useMaintenanceWindowsList();
  const edit = useEditMaintenanceWindow();

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <SearchFilters
          className="w-full"
          fields={[
            {
              id: 'status',
              label: 'Status',
              icon: <Activity />,
              value: list.filter,
              items: {
                all: 'Any status',
                ...Object.fromEntries(
                  maintenanceWindowFilterOptions
                    .filter((opt) => opt.value !== 'all')
                    .map((opt) => [opt.value, opt.label])
                ),
              },
              onChange: (value) => list.setFilter(value as MaintenanceWindowsFilter),
            },
            {
              id: 'date',
              label: 'Starts',
              icon: <CalendarDays />,
              value: list.datePreset,
              emptyValue: 'any',
              operator: 'in',
              items: maintenanceWindowDateOptions,
              onChange: (value) => list.setDatePreset(value as MaintenanceWindowDatePreset),
            },
          ]}
          display={[
            createSortFilter({
              sortBy: list.sortBy,
              sortOrder: list.sortOrder,
              options: sortOptions,
              onChange: (sort) => list.setSort(sort.sortBy, sort.sortOrder),
            }),
          ]}
        />
      </div>

      {list.isLoading && (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
        </div>
      )}

      {!list.isLoading && list.windows.length === 0 && (
        <Empty>
          <EmptyHeader>
            <EmptyMedia>
              <EmptyIllustration icon={CalendarClock} />
            </EmptyMedia>
            <EmptyTitle>
              {list.filter !== 'all'
                ? 'No matching maintenance windows'
                : 'No maintenance windows yet'}
            </EmptyTitle>
            <EmptyDescription>
              {list.filter !== 'all'
                ? 'Change your filters to see more results.'
                : 'Schedule a maintenance window to pause alerts during planned work.'}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}

      {!list.isLoading && list.windows.length > 0 && (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.windows.map((window) => {
            const scope = window.monitorId
              ? (list.monitorsById.get(window.monitorId)?.name ?? 'Deleted monitor')
              : 'All monitors';
            return (
              <MaintenanceWindowsListItem
                key={window.id}
                window={window}
                scope={scope}
                isDeleting={list.isDeleting}
                onEdit={edit.openForEdit}
                onDelete={list.onDelete}
              />
            );
          })}
        </ul>
      )}

      {list.meta && list.meta.total > 0 ? (
        <ListFooterBar
          selectedCount={0}
          itemLabel="maintenance windows"
          page={list.page}
          perPage={list.perPage}
          total={list.meta.total}
          totalPages={list.meta.totalPages}
          onPageChange={list.setPage}
        />
      ) : null}

      <EditMaintenanceWindowDialog
        isOpen={edit.isOpen}
        onOpenChange={edit.handleOpenChange}
        form={edit.form}
        onSubmit={edit.handleSubmit}
        isSubmitting={edit.isSubmitting}
      />
    </section>
  );
};

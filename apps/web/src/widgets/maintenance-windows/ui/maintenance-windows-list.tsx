'use client';

import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@statter/ui/components/empty';

import {
  Activity,
  BellOff,
  CalendarClock,
  CalendarDays,
  Clock,
  LayoutGrid,
  Rows3,
  Wrench,
} from 'lucide-react';

import {
  EditMaintenanceWindowDialog,
  useEditMaintenanceWindow,
} from '@/features/maintenance-window';
import {
  SearchFilters,
  createSortFilter,
  createdAtSortOptions,
  nameSortOptions,
  type SortOption,
} from '@/shared/ui/search-filters';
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
import {
  MAINTENANCE_DISPLAY_PROPERTIES,
  type ListViewMode,
} from '@/entities/workspace-preferences';
import { useMaintenanceDisplay } from '../model/use-maintenance-display';
import { useMaintenanceWindowsList } from '../model/use-maintenance-windows-list';
import { MaintenanceWindowsListItem } from './maintenance-windows-list-item';
import { MaintenanceWindowsTable } from './maintenance-windows-table';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';

const sortOptions = [
  { sortBy: 'startsAt', sortOrder: 'DESC', label: 'Latest start' },
  { sortBy: 'startsAt', sortOrder: 'ASC', label: 'Earliest start' },
  { sortBy: 'endsAt', sortOrder: 'DESC', label: 'Latest end' },
  { sortBy: 'endsAt', sortOrder: 'ASC', label: 'Earliest end' },
  ...createdAtSortOptions,
  ...nameSortOptions,
] as const satisfies readonly SortOption<MaintenanceWindowSortField>[];

export const MaintenanceWindowsList = () => {
  const maintenanceDisplay = useMaintenanceDisplay();
  const { display } = maintenanceDisplay;
  const list = useMaintenanceWindowsList({
    sortBy: display.sortBy as MaintenanceWindowSortField,
    sortOrder: display.sortOrder,
  });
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
          view={{
            value: display.viewMode,
            onChange: (value) => maintenanceDisplay.setViewMode(value as ListViewMode),
            options: [
              { value: 'cards', label: 'Cards', icon: <LayoutGrid /> },
              { value: 'rows', label: 'Rows', icon: <Rows3 /> },
            ],
          }}
          display={[
            createSortFilter({
              sortBy: display.sortBy as MaintenanceWindowSortField,
              sortOrder: display.sortOrder,
              options: sortOptions,
              onChange: (sort) => maintenanceDisplay.setSort(sort.sortBy, sort.sortOrder),
            }),
          ]}
          displayProperties={{
            options: MAINTENANCE_DISPLAY_PROPERTIES,
            value: display.displayProperties,
            onChange: maintenanceDisplay.setDisplayProperties,
          }}
        />
      </div>

      {list.isLoading && (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-56 rounded-xl" />
          ))}
        </div>
      )}

      {!list.isLoading && list.windows.length === 0 && (
        <Empty className="md:mt-20">
          <EmptyHeader>
            <EmptyMedia>
              <EmptyIllustration icon={CalendarClock} accents={[Wrench, Clock, BellOff]} />
            </EmptyMedia>
            <EmptyTitle>
              {list.filter !== 'all' || list.datePreset !== 'any'
                ? 'No matching maintenance windows'
                : 'No maintenance windows yet'}
            </EmptyTitle>
            <EmptyDescription>
              {list.filter !== 'all' || list.datePreset !== 'any'
                ? 'Change your filters to see more results.'
                : 'Schedule a maintenance window to pause alerts during planned work.'}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}

      {!list.isLoading && list.windows.length > 0 ? (
        display.viewMode === 'rows' ? (
          <MaintenanceWindowsTable
            windows={list.windows}
            displayProperties={display.displayProperties}
            isDeleting={list.isDeleting}
            onEdit={edit.openForEdit}
            onDelete={list.onDelete}
          />
        ) : (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {list.windows.map((window) => (
              <MaintenanceWindowsListItem
                key={window.id}
                window={window}
                displayProperties={display.displayProperties}
                isDeleting={list.isDeleting}
                onEdit={edit.openForEdit}
                onDelete={list.onDelete}
              />
            ))}
          </ul>
        )
      ) : null}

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

'use client';

import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@statter/ui/components/empty';

import { CalendarClock } from 'lucide-react';

import {
  EditMaintenanceWindowDialog,
  useEditMaintenanceWindow,
} from '@/features/maintenance-window';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@statter/ui/components/select';
import { Skeleton } from '@statter/ui/components/skeleton';
import { maintenanceWindowFilterOptions } from '@/entities/maintenance-window';
import type { MaintenanceWindowsFilter } from '@/entities/maintenance-window';
import { useMaintenanceWindowsList } from '../model/use-maintenance-windows-list';
import { MaintenanceWindowsListItem } from './maintenance-windows-list-item';

export const MaintenanceWindowsList = () => {
  const list = useMaintenanceWindowsList();
  const edit = useEditMaintenanceWindow();

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Select
          items={Object.fromEntries(
            maintenanceWindowFilterOptions.map((opt) => [opt.value, opt.label])
          )}
          value={list.filter}
          onValueChange={(v) => v && list.setFilter(v as MaintenanceWindowsFilter)}
        >
          <SelectTrigger size="sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {maintenanceWindowFilterOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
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
            <EmptyMedia variant="icon">
              <CalendarClock className="size-5" />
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

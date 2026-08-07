'use client';

import { Pencil, Trash2 } from 'lucide-react';
import { EditMaintenanceWindowDialog, useEditMaintenanceWindow } from '@/features/maintenance-window';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { Skeleton } from '@/shared/ui/skeleton';
import {
  describeRecurrence,
  getMaintenanceWindowStatus,
  maintenanceWindowFilterOptions,
} from '@/entities/maintenance-window';
import type { MaintenanceWindow, MaintenanceWindowsFilter } from '@/entities/maintenance-window';
import { useMaintenanceWindowsList } from '../model/use-maintenance-windows-list';

const formatDate = (iso: string) => {
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatDateOnly = (iso: string) => {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: '2-digit' });
};

const describeSchedule = (w: MaintenanceWindow): string => {
  if (w.recurrence === 'once') {
    return `${formatDate(w.startsAt)} → ${w.endsAt ? formatDate(w.endsAt) : '—'}`;
  }
  const suffix = w.endsAt ? ` · until ${formatDateOnly(w.endsAt)}` : ` · from ${formatDateOnly(w.startsAt)}`;
  return `${describeRecurrence(w)}${suffix}`;
};

const statusBadge = (status: 'active' | 'upcoming' | 'past') => {
  if (status === 'active') {
    return <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">Active</Badge>;
  }
  if (status === 'upcoming') {
    return <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100">Upcoming</Badge>;
  }
  return <Badge variant="outline">Past</Badge>;
};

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
          <SelectTrigger size="sm" className="w-[160px]">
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
        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      )}

      {!list.isLoading && list.windows.length === 0 && (
        <div className="rounded-2xl border border-dashed border-neutral-300 px-4 py-10 text-center text-sm text-neutral-500">
          No maintenance windows.
        </div>
      )}

      {!list.isLoading && list.windows.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40">
              <tr>
                <th className="px-4 py-2 text-left font-medium">Name</th>
                <th className="px-4 py-2 text-left font-medium">Scope</th>
                <th className="px-4 py-2 text-left font-medium">Schedule</th>
                <th className="px-4 py-2 text-left font-medium">Status</th>
                <th className="px-4 py-2 text-right font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {list.windows.map((w) => {
                const status = getMaintenanceWindowStatus(w);
                const scope = w.monitorId
                  ? list.monitorsById.get(w.monitorId)?.name ?? 'Deleted monitor'
                  : 'All monitors';
                return (
                  <tr key={w.id} className="border-b last:border-0">
                    <td className="px-4 py-2">
                      <div className="font-medium">{w.name}</div>
                      {w.description && (
                        <div className="text-xs text-muted-foreground">{w.description}</div>
                      )}
                    </td>
                    <td className="px-4 py-2 text-muted-foreground">{scope}</td>
                    <td className="px-4 py-2 text-xs">{describeSchedule(w)}</td>
                    <td className="px-4 py-2">{statusBadge(status)}</td>
                    <td className="px-4 py-2 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => edit.openForEdit(w)}
                          aria-label="Edit maintenance window"
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={list.isDeleting}
                          onClick={() => list.onDelete(w.id)}
                          aria-label="Delete maintenance window"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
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

import { describeRecurrence, getMaintenanceWindowStatus, MaintenanceWindow } from '@/entities';
import { Badge, Button } from '@statter/ui/components';
import { Pencil, Trash2 } from 'lucide-react';
import React from 'react';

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
  const suffix = w.endsAt
    ? ` · until ${formatDateOnly(w.endsAt)}`
    : ` · from ${formatDateOnly(w.startsAt)}`;
  return `${describeRecurrence(w)}${suffix}`;
};

const statusBadge = (status: 'active' | 'upcoming' | 'past') => {
  if (status === 'active') {
    return (
      <Badge className="shrink-0 bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
        Active
      </Badge>
    );
  }
  if (status === 'upcoming') {
    return <Badge className="shrink-0 bg-blue-100 text-blue-800 hover:bg-blue-100">Upcoming</Badge>;
  }
  return (
    <Badge className="shrink-0" variant="outline">
      Past
    </Badge>
  );
};
interface MaintenanceWindowsListItemProps {
  window: MaintenanceWindow;
  scope: string;
  isDeleting: boolean;
  onEdit: (w: MaintenanceWindow) => void;
  onDelete: (id: string) => void;
}

const MaintenanceWindowsListItem = ({
  window: w,
  scope,
  isDeleting,
  onEdit,
  onDelete,
}: MaintenanceWindowsListItemProps) => {
  const status = getMaintenanceWindowStatus(w);

  return (
    <div key={w.id} className="h-full p-2 bg-zinc-50 border border-neutral-200 rounded-xl">
      <article className="flex h-full flex-col gap-4 rounded-lg p-4 shadow-md shadow-foreground/7.5 bg-background">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <h3 className="wrap-break-word text-sm font-medium">{w.name}</h3>
            {w.description && (
              <p className="wrap-break-word text-xs text-muted-foreground">{w.description}</p>
            )}
          </div>
          {statusBadge(status)}
        </div>
        <dl className="space-y-3 text-sm">
          <div>
            <dt className="text-xs text-muted-foreground">Scope</dt>
            <dd className="mt-1 wrap-break-word">{scope}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Schedule</dt>
            <dd className="mt-1">{describeSchedule(w)}</dd>
          </div>
        </dl>
        <div className="mt-auto flex items-center justify-end gap-1">
          <Button variant="outline" onClick={() => onEdit(w)} aria-label="Edit maintenance window">
            <Pencil className="size-4" />
            Edit
          </Button>
          <Button
            variant="outline"
            disabled={isDeleting}
            onClick={() => onDelete(w.id)}
            aria-label="Delete maintenance window"
          >
            <Trash2 className="size-4" />
            Delete
          </Button>
        </div>
      </article>
    </div>
  );
};

export { MaintenanceWindowsListItem };

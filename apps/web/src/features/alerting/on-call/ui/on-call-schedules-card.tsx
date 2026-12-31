'use client';

import { useState } from 'react';
import {
  CalendarClock,
  Clock,
  MoreHorizontal,
  Pause,
  Pencil,
  Play,
  Plus,
  Trash,
  UserRound,
  Users,
} from 'lucide-react';
import { onCallRotationVariantLabel, type OnCallSchedule } from '@/entities/on-call-schedule';
import type { EscalationPolicy } from '@/entities/escalation-policy';
import { cn } from '@/shared/lib/utils';
import { StatusDot, UserBadge, type UserBadgeValue } from '@/shared/ui/list-meta';
import { Button } from '@statter/ui/components/button';
import { Skeleton } from '@statter/ui/components/skeleton';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@statter/ui/components/dropdown-menu';
import { ALERTING_ROW_FOCUS_CLASS, alertingRowId } from '../../flow/model/row-id';
import { pluralize } from '../../shared/lib/describe';
import {
  AlertingEmptyState,
  AlertingListSkeleton,
  AlertingSectionHeader,
} from '../../shared/ui/alerting-section';
import { ConfirmDeleteDialog } from '../../shared/ui/confirm-delete-dialog';
import { useAssignableMembers } from '../model/use-assignable-members';
import { useOnCallRow } from '../model/use-on-call-row';
import { useOnCallSchedules } from '../model/use-on-call-schedules';
import { OnCallScheduleDialog } from './on-call-schedule-dialog';

const policiesPaging = (policies: EscalationPolicy[], scheduleId: string) =>
  policies.filter((policy) =>
    policy.tiers.some((tier) =>
      tier.targets.some(
        (target) => target.variant === 'on_call' && target.scheduleId === scheduleId
      )
    )
  );

interface RotationRowProps {
  schedule: OnCallSchedule;
  pagedBy: EscalationPolicy[];
  badgeFor: (userId: string) => UserBadgeValue | null;
  onEdit: () => void;
  onToggle: () => void;
  onDelete: () => void;
}

const RotationRow = ({
  schedule,
  pagedBy,
  badgeFor,
  onEdit,
  onToggle,
  onDelete,
}: RotationRowProps) => {
  const row = useOnCallRow(schedule, badgeFor);
  const summary = [
    onCallRotationVariantLabel[schedule.variant],
    pluralize(schedule.participants.length, 'person', 'people'),
    row.nextHandoff ? `next handoff ${row.nextHandoff}` : null,
    schedule.timezone,
    pagedBy.length
      ? `paged by ${pagedBy.map((policy) => policy.name).join(', ')}`
      : 'not used by any policy',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <li
      id={alertingRowId('rotation', schedule.id)}
      className={cn(
        'group/row flex min-h-14 items-center gap-3 px-3 py-2 transition-colors hover:bg-muted/40',
        !schedule.enabled && 'bg-muted/20',
        ALERTING_ROW_FOCUS_CLASS
      )}
    >
      <span className="flex size-5 shrink-0 items-center justify-center text-muted-foreground">
        <CalendarClock className="size-3.5" aria-hidden />
      </span>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onEdit}
            className={cn(
              'truncate text-left text-sm font-medium text-foreground outline-none hover:underline focus-visible:underline',
              !schedule.enabled && 'text-muted-foreground'
            )}
          >
            {schedule.name}
          </button>
          <StatusDot meta={row.status} />
        </div>
        <p className="truncate text-xs text-muted-foreground" title={summary}>
          {summary}
        </p>
      </div>

      <div className="hidden shrink-0 items-center gap-2 text-xs text-muted-foreground md:flex">
        {row.isLoadingOnCall ? (
          <Skeleton className="h-5 w-28" />
        ) : row.onCall ? (
          <>
            <span>On call</span>
            <UserBadge user={row.onCall} />
          </>
        ) : null}
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              size="icon-sm"
              variant="ghost"
              className="shrink-0 text-muted-foreground opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100 focus-visible:opacity-100 data-popup-open:opacity-100 data-popup-open:bg-muted"
              aria-label={`Actions for ${schedule.name}`}
            />
          }
        >
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem onClick={onEdit}>
            <Pencil />
            Edit
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onToggle}>
            {schedule.enabled ? <Pause /> : <Play />}
            {schedule.enabled ? 'Pause' : 'Resume'}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={onDelete}>
            <Trash />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
};

interface OnCallSchedulesCardProps {
  policies: EscalationPolicy[];
}

const OnCallSchedulesCard = ({ policies }: OnCallSchedulesCardProps) => {
  const { schedules, isLoading, create, update, remove, isSaving, isDeleting } =
    useOnCallSchedules();
  const { badgeFor } = useAssignableMembers();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<OnCallSchedule | null>(null);
  const [deleting, setDeleting] = useState<OnCallSchedule | null>(null);

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (schedule: OnCallSchedule) => {
    setEditing(schedule);
    setDialogOpen(true);
  };

  const deletingPagedBy = deleting ? policiesPaging(policies, deleting.id) : [];

  return (
    <section className="flex flex-col gap-4">
      <AlertingSectionHeader
        title="On-call rotations"
        description="Who holds the pager right now. People take turns, and escalation steps set to “Whoever is on call” reach the person whose turn it is."
        action={
          <Button onClick={openCreate}>
            <Plus />
            New rotation
          </Button>
        }
      />

      {isLoading ? (
        <AlertingListSkeleton rows={2} />
      ) : schedules.length === 0 ? (
        <AlertingEmptyState
          icon={CalendarClock}
          accents={[Clock, UserRound, Users]}
          title="No on-call rotations yet"
          description="Without a rotation, escalation can only reach fixed channels or the whole team. Add your team, pick weekly or daily turns, and the right person gets paged."
          action={
            <Button onClick={openCreate}>
              <Plus />
              Create your first rotation
            </Button>
          }
        />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-background">
          {schedules.map((schedule) => (
            <RotationRow
              key={schedule.id}
              schedule={schedule}
              pagedBy={policiesPaging(policies, schedule.id)}
              badgeFor={badgeFor}
              onEdit={() => openEdit(schedule)}
              onToggle={() =>
                void update(schedule.id, { enabled: !schedule.enabled }).catch(() => undefined)
              }
              onDelete={() => setDeleting(schedule)}
            />
          ))}
        </ul>
      )}

      <OnCallScheduleDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        schedule={editing}
        policies={policies}
        isSaving={isSaving}
        onSubmit={(payload) => (editing ? update(editing.id, payload) : create(payload))}
      />

      <ConfirmDeleteDialog
        open={Boolean(deleting)}
        onOpenChange={(next) => !next && setDeleting(null)}
        title={`Delete “${deleting?.name ?? ''}”?`}
        description={
          deletingPagedBy.length
            ? `${deletingPagedBy.map((policy) => policy.name).join(', ')} still ${deletingPagedBy.length === 1 ? 'pages' : 'page'} this rotation — those steps will reach nobody until you pick another rotation.`
            : 'No escalation policy pages this rotation, so deleting it changes nothing else.'
        }
        confirmLabel="Delete rotation"
        isPending={isDeleting}
        onConfirm={() => {
          if (!deleting) return;
          remove(deleting.id).then(
            () => setDeleting(null),
            () => undefined
          );
        }}
      />
    </section>
  );
};

export { OnCallSchedulesCard };

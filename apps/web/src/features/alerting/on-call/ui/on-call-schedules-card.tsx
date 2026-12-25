'use client';

import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@statter/ui/components/empty';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarClock, EllipsisVertical, Pencil, Plus, Trash, UserRound } from 'lucide-react';
import { onCallRotationVariantLabel, type OnCallSchedule } from '@/entities/on-call-schedule';
import { onCallScheduleApi, workspaceApi } from '@/shared/api';
import { Badge } from '@statter/ui/components/badge';
import { Button } from '@statter/ui/components/button';
import {
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@statter/ui/components/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@statter/ui/components/dropdown-menu';
import { cn } from '@/shared/lib/utils';
import { ALERTING_ROW_FOCUS_CLASS, alertingRowId } from '../../flow/model/row-id';
import { useOnCallSchedules } from '../model/use-on-call-schedules';
import { OnCallScheduleDialog } from './on-call-schedule-dialog';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';

const CurrentOnCallBadge = ({
  scheduleId,
  emailFor,
}: {
  scheduleId: string;
  emailFor: (userId: string) => string;
}) => {
  const currentQuery = useQuery({
    queryKey: ['on-call-current', scheduleId],
    queryFn: () => onCallScheduleApi.current(scheduleId),
    staleTime: 60_000,
  });

  const participant = currentQuery.data?.participant;
  if (!participant) return null;

  return (
    <Badge
      variant="outline"
      className="border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
    >
      <UserRound className="mr-1 size-3" />
      {emailFor(participant.userId)}
    </Badge>
  );
};

interface OnCallSchedulesCardProps {
  hideTitle?: boolean;
}

const OnCallSchedulesCard = ({ hideTitle = false }: OnCallSchedulesCardProps = {}) => {
  const { schedules, isLoading, create, update, remove, isSaving } = useOnCallSchedules();

  const membersQuery = useQuery({
    queryKey: ['workspace-members', 'assignable'],
    queryFn: () => workspaceApi.listMembers({ perPage: 100 }),
  });

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<OnCallSchedule | null>(null);

  const emailFor = (userId: string) =>
    membersQuery.data?.data.find((member) => member.userId === userId)?.email ?? userId;

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (schedule: OnCallSchedule) => {
    setEditing(schedule);
    setDialogOpen(true);
  };

  return (
    <section className="space-y-4">
      <CardHeader className="px-0">
        <div className="space-y-1">
          {!hideTitle ? (
            <CardTitle className="text-base font-semibold text-neutral-900">
              On-call rotations
            </CardTitle>
          ) : null}
          <CardDescription>
            Who carries the pager, and when it changes hands. Personal quiet hours are respected
            unless the incident is a SEV-1.
          </CardDescription>
        </div>
        <CardAction>
          <Button onClick={openCreate}>
            <Plus className="mr-1.5 size-4" />
            New rotation
          </Button>
        </CardAction>
      </CardHeader>

      <CardContent className="space-y-3 px-0">
        {isLoading ? (
          <div className="space-y-2">
            {[0, 1].map((index) => (
              <div key={index} className="h-20 animate-pulse rounded-2xl bg-neutral-100" />
            ))}
          </div>
        ) : schedules.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia>
                <EmptyIllustration icon={CalendarClock} />
              </EmptyMedia>
              <EmptyTitle>No rotations yet</EmptyTitle>
              <EmptyDescription>
                Add a rotation to put a person on call. Until then, escalation tiers can only reach
                fixed channels.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          schedules.map((schedule) => (
            <article
              key={schedule.id}
              id={alertingRowId('rotation', schedule.id)}
              className={cn(
                'group flex items-start gap-3 rounded-2xl border border-border bg-card px-4 py-3 transition-all hover:border-border hover:bg-muted/50',
                ALERTING_ROW_FOCUS_CLASS
              )}
            >
              <div className="mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground">
                <CalendarClock className="size-5" />
              </div>

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="break-words text-base leading-tight font-semibold text-foreground">
                    {schedule.name}
                  </span>
                  <Badge variant="outline" className="border-border text-muted-foreground">
                    {onCallRotationVariantLabel[schedule.variant]}
                  </Badge>
                  {schedule.enabled ? (
                    <CurrentOnCallBadge scheduleId={schedule.id} emailFor={emailFor} />
                  ) : (
                    <Badge variant="outline" className="border-border text-muted-foreground">
                      Disabled
                    </Badge>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                  <span>
                    {schedule.participants.length}{' '}
                    {schedule.participants.length === 1 ? 'person' : 'people'} ·{' '}
                    {schedule.variant === 'follow_the_sun'
                      ? 'shifts split across the day'
                      : `handover at ${schedule.handoffTime}`}{' '}
                    · {schedule.timezone}
                  </span>
                </div>

                {schedule.participants.length > 0 ? (
                  <p className="truncate text-xs text-muted-foreground">
                    {schedule.participants
                      .map((participant) => emailFor(participant.userId))
                      .join(' → ')}
                  </p>
                ) : null}
              </div>

              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      className="rounded-xl border border-transparent text-muted-foreground hover:border-border"
                    />
                  }
                >
                  <EllipsisVertical className="size-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuItem onClick={() => openEdit(schedule)}>
                    <Pencil className="size-3.5" />
                    Edit rotation
                  </DropdownMenuItem>
                  <DropdownMenuItem variant="destructive" onClick={() => remove(schedule.id)}>
                    <Trash className="size-3.5" />
                    Delete rotation
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </article>
          ))
        )}
      </CardContent>

      <OnCallScheduleDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        schedule={editing}
        isSaving={isSaving}
        onSubmit={(payload) => (editing ? update(editing.id, payload) : create(payload))}
      />
    </section>
  );
};

export { OnCallSchedulesCard };

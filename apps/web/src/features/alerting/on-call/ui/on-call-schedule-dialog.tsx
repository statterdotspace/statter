'use client';

import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@statter/ui/components/empty';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { GripVertical, Plus, Trash2, Users } from 'lucide-react';
import {
  onCallRotationVariantHint,
  onCallRotationVariantLabel,
  onCallRotationVariantOptions,
  type CreateOnCallSchedulePayload,
  type OnCallParticipant,
  type OnCallRotationVariant,
  type OnCallSchedule,
} from '@/entities/on-call-schedule';
import { workspaceApi } from '@/shared/api';
import {
  createDateFormatter,
  parseInTimezone,
  useDateFormatter,
  type DateFormatter,
} from '@/shared/lib/date';
import { Button } from '@statter/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@statter/ui/components/dialog';
import { Input } from '@statter/ui/components/input';
import { FieldLabel } from '@statter/ui/components/field-label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@statter/ui/components/select';
import { Switch } from '@statter/ui/components/switch';
import { SelectGroup } from '@statter/ui/components';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';

interface OnCallScheduleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schedule?: OnCallSchedule | null;
  onSubmit: (payload: CreateOnCallSchedulePayload) => Promise<unknown>;
  isSaving: boolean;
}

interface FormState {
  name: string;
  variant: OnCallRotationVariant;
  timezone: string;
  handoffTime: string;
  startsAt: string;
  participants: OnCallParticipant[];
  enabled: boolean;
}

const emptyForm = (formatter: DateFormatter): FormState => ({
  name: '',
  variant: 'weekly',
  // The user's own zone is right far more often than UTC.
  timezone: formatter.timezone,
  handoffTime: '09:00',
  startsAt: formatter.toDateTimeInput(new Date()),
  participants: [],
  enabled: true,
});

const toForm = (schedule: OnCallSchedule, formatter: DateFormatter): FormState => ({
  name: schedule.name,
  variant: schedule.variant,
  timezone: schedule.timezone,
  handoffTime: schedule.handoffTime,
  // The anchor is shown on the schedule's own clock, not the viewer's.
  startsAt: createDateFormatter(schedule.timezone).toDateTimeInput(schedule.startsAt),
  participants: schedule.participants,
  enabled: schedule.enabled,
});

const OnCallScheduleDialog = ({
  open,
  onOpenChange,
  schedule,
  onSubmit,
  isSaving,
}: OnCallScheduleDialogProps) => {
  const formatter = useDateFormatter();
  const [form, setForm] = useState<FormState>(() => emptyForm(formatter));

  const membersQuery = useQuery({
    queryKey: ['workspace-members', 'assignable'],
    queryFn: () => workspaceApi.listMembers({ perPage: 100 }),
    enabled: open,
  });

  useEffect(() => {
    if (!open) return;
    setForm(schedule ? toForm(schedule, formatter) : emptyForm(formatter));
  }, [open, schedule, formatter]);

  const patch = (values: Partial<FormState>) => setForm((current) => ({ ...current, ...values }));

  // Pending invitations have no account yet, so they cannot take a shift.
  const members = (membersQuery.data?.data ?? []).filter((member) => member.userId);
  const available = members.filter(
    (member) => !form.participants.some((participant) => participant.userId === member.userId)
  );

  const addParticipant = (userId: string) =>
    patch({ participants: [...form.participants, { userId }] });

  const removeParticipant = (userId: string) =>
    patch({
      participants: form.participants.filter((participant) => participant.userId !== userId),
    });

  const emailFor = (userId: string) =>
    members.find((member) => member.userId === userId)?.email ?? userId;

  const handleSubmit = async () => {
    await onSubmit({
      name: form.name.trim(),
      variant: form.variant,
      timezone: form.timezone,
      handoffTime: form.handoffTime,
      // The anchor is wall-clock time in the rotation's own zone.
      startsAt: parseInTimezone(form.startsAt, form.timezone)?.toISOString() ?? '',
      participants: form.participants,
      enabled: form.enabled,
    });
    onOpenChange(false);
  };

  const canSubmit = form.name.trim().length > 0 && form.participants.length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{schedule ? 'Edit rotation' : 'New on-call rotation'}</DialogTitle>
          <DialogDescription>
            Participants take the pager in the order listed below, starting from the anchor date.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 px-6 py-5">
          <div className="space-y-1.5">
            <FieldLabel
              htmlFor="rotation-name"
              hint="A name for this on-call rotation, referenced by escalation policies."
            >
              Name
            </FieldLabel>
            <Input
              id="rotation-name"
              value={form.name}
              onChange={(event) => patch({ name: event.target.value })}
              placeholder="Platform weekday rotation"
            />
          </div>

          <div className="space-y-1.5">
            <FieldLabel hint="How the pager rotates between participants (e.g. daily, weekly, follow the sun).">
              Rotation
            </FieldLabel>
            <Select
              items={onCallRotationVariantLabel}
              value={form.variant}
              onValueChange={(value) => patch({ variant: value as OnCallRotationVariant })}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {onCallRotationVariantOptions.map((variant) => (
                    <SelectItem key={variant} value={variant}>
                      {onCallRotationVariantLabel[variant]}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <p className="text-xs text-neutral-500">{onCallRotationVariantHint[form.variant]}</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <FieldLabel
                htmlFor="rotation-start"
                hint="The anchor date the rotation is calculated from. The first participant is on call at this moment."
              >
                Starts at
              </FieldLabel>
              <Input
                id="rotation-start"
                type="datetime-local"
                value={form.startsAt}
                onChange={(event) => patch({ startsAt: event.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <FieldLabel
                htmlFor="rotation-handoff"
                hint="The time of day the pager is handed to the next participant."
              >
                Handoff time
              </FieldLabel>
              <Input
                id="rotation-handoff"
                type="time"
                value={form.handoffTime}
                onChange={(event) => patch({ handoffTime: event.target.value })}
                disabled={form.variant === 'follow_the_sun'}
              />
            </div>
            <div className="space-y-1.5">
              <FieldLabel
                htmlFor="rotation-timezone"
                hint="The IANA timezone used to interpret the handoff time (e.g. Europe/Kyiv)."
              >
                Timezone
              </FieldLabel>
              <Input
                id="rotation-timezone"
                value={form.timezone}
                onChange={(event) => patch({ timezone: event.target.value })}
                placeholder="Europe/Kyiv"
              />
            </div>
          </div>

          <div className="space-y-2">
            <FieldLabel hint="People in the rotation, in the order they take the pager. Add them from your workspace members.">
              Participants
            </FieldLabel>

            {form.participants.length === 0 ? (
              <Empty>
                <EmptyHeader>
                  <EmptyMedia>
                    <EmptyIllustration icon={Users} className="w-24" />
                  </EmptyMedia>
                  <EmptyTitle>No participants yet</EmptyTitle>
                  <EmptyDescription>
                    Add workspace members in the order they should take the pager.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <ol className="space-y-1.5">
                {form.participants.map((participant, index) => (
                  <li
                    key={participant.userId}
                    className="flex items-center gap-2 rounded-lg border border-neutral-200 px-3 py-2 text-sm"
                  >
                    <GripVertical className="size-3.5 text-neutral-300" />
                    <span className="text-xs font-mono text-neutral-400">{index + 1}</span>
                    <span className="truncate">{emailFor(participant.userId)}</span>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="ml-auto text-rose-600 hover:text-rose-700"
                      onClick={() => removeParticipant(participant.userId)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </li>
                ))}
              </ol>
            )}

            {available.length > 0 ? (
              <Select
                items={Object.fromEntries(
                  available.map((member) => [member.userId as string, member.email])
                )}
                value=""
                onValueChange={(value) => value && addParticipant(value)}
              >
                <SelectTrigger size="sm" className="w-full">
                  <Plus className="size-3.5" />
                  <SelectValue placeholder="Add a participant" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {available.map((member) => (
                      <SelectItem key={member.userId} value={member.userId as string}>
                        {member.email}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            ) : null}
          </div>

          <label className="flex items-center justify-between gap-4 border-t border-neutral-100 pt-4 text-sm">
            <span className="font-medium">Enabled</span>
            <Switch
              checked={form.enabled}
              onCheckedChange={(checked) => patch({ enabled: checked })}
            />
          </label>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!canSubmit || isSaving}>
            {isSaving ? 'Saving…' : schedule ? 'Save changes' : 'Create rotation'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { OnCallScheduleDialog };

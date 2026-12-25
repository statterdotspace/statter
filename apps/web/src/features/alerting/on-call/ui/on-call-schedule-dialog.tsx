'use client';

import {
  ArrowDown,
  ArrowUp,
  CalendarClock,
  Globe,
  Layers,
  Plus,
  TriangleAlert,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import {
  onCallRotationVariantLabel,
  onCallRotationVariantOptions,
  type CreateOnCallSchedulePayload,
  type OnCallRotationVariant,
  type OnCallSchedule,
} from '@/entities/on-call-schedule';
import type { EscalationPolicy } from '@/entities/escalation-policy';
import { cn } from '@/shared/lib/utils';
import { StatusDot, UserBadge } from '@/shared/ui/list-meta';
import { Button } from '@statter/ui/components/button';
import { Combobox } from '@statter/ui/components/combobox-select';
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
import { Switch } from '@statter/ui/components/switch';
import { ToggleGroup, ToggleGroupItem } from '@statter/ui/components/toggle-group';
import { pluralize } from '../../shared/lib/describe';
import { alertingStatusMeta } from '../../shared/lib/status';
import {
  AlertingPreviewCard,
  PreviewBadge,
  PreviewRow,
} from '../../shared/ui/alerting-preview-card';
import { AlertingScene } from '../../shared/ui/alerting-scene';
import { FieldError, FormSection } from '../../shared/ui/form-section';
import { useOnCallScheduleForm } from '../model/use-on-call-schedule-form';

interface OnCallScheduleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schedule?: OnCallSchedule | null;
  policies: EscalationPolicy[];
  onSubmit: (payload: CreateOnCallSchedulePayload) => Promise<unknown>;
  isSaving: boolean;
}

const OnCallScheduleDialog = ({
  open,
  onOpenChange,
  schedule = null,
  policies,
  onSubmit,
  isSaving,
}: OnCallScheduleDialogProps) => {
  const {
    form,
    patch,
    members,
    available,
    badgeFor,
    addParticipant,
    removeParticipant,
    moveParticipant,
    timezoneOptions,
    variantHint,
    errors,
    handleSubmit,
    preview,
  } = useOnCallScheduleForm({ open, schedule, policies, onSubmit, onOpenChange });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{schedule ? 'Edit rotation' : 'New on-call rotation'}</DialogTitle>
          <DialogDescription>
            People take turns holding the pager. An escalation step set to “Whoever is on call”
            reaches the person whose turn it is.
          </DialogDescription>
        </DialogHeader>

        <form
          id="on-call-schedule-form"
          onSubmit={handleSubmit}
          noValidate
          className="grid gap-x-6 gap-y-5 px-6 py-5 md:grid-cols-[minmax(0,1fr)_20rem]"
        >
          <div className="flex min-w-0 flex-col gap-6">
            <div className="flex flex-col gap-1.5">
              <FieldLabel htmlFor="rotation-name">Name</FieldLabel>
              <Input
                id="rotation-name"
                value={form.name}
                onChange={(event) => patch({ name: event.target.value })}
                placeholder="Platform team"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'rotation-name-error' : undefined}
                autoFocus
              />
              <FieldError id="rotation-name-error">{errors.name}</FieldError>
            </div>

            <FormSection
              step={1}
              title="People"
              description="In the order they take the pager. After the last person it starts again from the top."
            >
              {form.participants.length > 0 ? (
                <ol className="flex flex-col gap-1.5">
                  {form.participants.map((participant, index) => (
                    <li
                      key={participant.userId}
                      className="flex h-10 items-center gap-2 rounded-lg border border-border bg-card pr-1 pl-3 text-sm"
                    >
                      <span className="w-4 font-mono text-xs text-muted-foreground tabular-nums">
                        {index + 1}
                      </span>
                      <UserBadge user={badgeFor(participant.userId)} />
                      <div className="ml-auto flex items-center">
                        <Button
                          type="button"
                          size="icon-sm"
                          variant="ghost"
                          aria-label="Move up"
                          disabled={index === 0}
                          onClick={() => moveParticipant(index, -1)}
                        >
                          <ArrowUp />
                        </Button>
                        <Button
                          type="button"
                          size="icon-sm"
                          variant="ghost"
                          aria-label="Move down"
                          disabled={index === form.participants.length - 1}
                          onClick={() => moveParticipant(index, 1)}
                        >
                          <ArrowDown />
                        </Button>
                        <Button
                          type="button"
                          size="icon-sm"
                          variant="ghost"
                          className="text-muted-foreground hover:text-destructive"
                          aria-label="Remove from rotation"
                          onClick={() => removeParticipant(participant.userId)}
                        >
                          <X />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : null}

              <Combobox
                id="rotation-add-participant"
                options={available.map((member) => ({
                  value: member.userId,
                  label: member.email,
                }))}
                value={null}
                onValueChange={(value) => value && addParticipant(value)}
                placeholder={
                  <span className="inline-flex items-center gap-1.5">
                    <Plus className="size-3.5" />
                    {available.length
                      ? 'Add a person'
                      : members.length
                        ? 'Everyone is already in the rotation'
                        : 'No members to add'}
                  </span>
                }
                searchPlaceholder="Search by email…"
                emptyState="No matching members."
                disabled={available.length === 0}
                className={cn('w-full', errors.participants && 'border-destructive/50')}
              />
              <FieldError id="rotation-participants-error">{errors.participants}</FieldError>
            </FormSection>

            <FormSection
              step={2}
              title="Schedule"
              description="How long each turn lasts and when the first one starts."
            >
              <div className="flex flex-col gap-1.5">
                <FieldLabel>Turn length</FieldLabel>
                <ToggleGroup
                  value={[form.variant]}
                  onValueChange={(value) => {
                    const next = value[0] as OnCallRotationVariant | undefined;
                    if (next) patch({ variant: next });
                  }}
                  variant="outline"
                  className="w-full"
                >
                  {onCallRotationVariantOptions.map((variant) => (
                    <ToggleGroupItem key={variant} value={variant} className="flex-1">
                      {onCallRotationVariantLabel[variant]}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
                <p className="text-xs text-muted-foreground">{variantHint}</p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <FieldLabel
                    htmlFor="rotation-start"
                    hint="The first person’s turn begins at this moment, and every turn after it is counted from here."
                  >
                    First turn starts
                  </FieldLabel>
                  <Input
                    id="rotation-start"
                    type="datetime-local"
                    value={form.startsAt}
                    onChange={(event) => patch({ startsAt: event.target.value })}
                    aria-invalid={Boolean(errors.startsAt)}
                    aria-describedby={errors.startsAt ? 'rotation-start-error' : undefined}
                  />
                  <FieldError id="rotation-start-error">{errors.startsAt}</FieldError>
                </div>
                <div className="flex flex-col gap-1.5">
                  <FieldLabel
                    htmlFor="rotation-handoff"
                    hint="The time of day the pager is meant to change hands. Follow the sun splits the day evenly instead."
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
              </div>

              <div className="flex flex-col gap-1.5">
                <FieldLabel
                  htmlFor="rotation-timezone"
                  hint="Start and handoff times are read on this clock, so a rotation keeps its hours when someone travels."
                >
                  Timezone
                </FieldLabel>
                <Combobox
                  id="rotation-timezone"
                  options={timezoneOptions}
                  value={form.timezone || null}
                  onValueChange={(value) => patch({ timezone: value })}
                  placeholder="Select a timezone"
                  searchPlaceholder="Search timezones…"
                  emptyState="No timezone found."
                  className={cn('w-full', errors.timezone && 'border-destructive/50')}
                />
                <FieldError id="rotation-timezone-error">{errors.timezone}</FieldError>
              </div>
            </FormSection>

            <FormSection title="Options">
              <label className="flex items-center justify-between gap-4 text-sm">
                <span>
                  <span className="block font-medium">Active</span>
                  <span className="block text-xs text-muted-foreground">
                    A paused rotation has nobody on call — escalation steps that point at it reach
                    no one.
                  </span>
                </span>
                <Switch
                  checked={form.enabled}
                  onCheckedChange={(checked) => patch({ enabled: checked })}
                />
              </label>
            </FormSection>
          </div>

          <aside className="flex flex-col gap-4 md:sticky md:top-0 md:self-start">
            <AlertingPreviewCard
              scene={<AlertingScene variant="rotation" {...preview.scene} className="px-2 pt-8" />}
              badges={
                <>
                  <PreviewBadge>
                    <StatusDot
                      meta={preview.enabled ? alertingStatusMeta.active : alertingStatusMeta.paused}
                    />
                  </PreviewBadge>
                  <PreviewBadge>
                    <Users className="size-3.5" aria-hidden />
                    {pluralize(form.participants.length, 'person', 'people')}
                  </PreviewBadge>
                </>
              }
              title={preview.name}
              placeholder="Untitled rotation"
              subtitle={`Times on the ${preview.timezone} clock`}
            >
              {!preview.enabled ? (
                <PreviewRow icon={UserRound} tone="warning">
                  Paused — nobody is on call.
                </PreviewRow>
              ) : preview.current ? (
                <PreviewRow icon={UserRound}>
                  On call now: <span className="text-foreground/80">{preview.current.email}</span>,
                  until {preview.current.until}
                </PreviewRow>
              ) : preview.startsLater ? (
                <PreviewRow icon={UserRound}>First turn starts {preview.startsLater}.</PreviewRow>
              ) : (
                <PreviewRow icon={UserRound} tone="warning">
                  Add people to see who is on call.
                </PreviewRow>
              )}
              {preview.enabled && preview.next.length ? (
                <PreviewRow icon={CalendarClock}>
                  Next:
                  <ol className="mt-0.5 flex flex-col gap-0.5">
                    {preview.next.map((shift, index) => (
                      <li key={index} className="truncate" title={shift.email}>
                        {shift.from} — {shift.email}
                      </li>
                    ))}
                  </ol>
                </PreviewRow>
              ) : null}
              {preview.handoffMismatch ? (
                <PreviewRow icon={TriangleAlert} tone="warning">
                  Turns change at {preview.handoffMismatch} — the time in “First turn starts”, not
                  the handoff time. Set the start to {form.handoffTime} to hand over then.
                </PreviewRow>
              ) : null}
              <PreviewRow icon={Globe}>{preview.timezone}</PreviewRow>
              {schedule ? (
                <PreviewRow icon={Layers} tone={preview.usedBy.length ? 'default' : 'warning'}>
                  {preview.usedBy.length
                    ? `Paged by ${preview.usedBy.join(', ')}`
                    : 'No escalation policy pages this rotation yet.'}
                </PreviewRow>
              ) : null}
            </AlertingPreviewCard>
          </aside>
        </form>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="on-call-schedule-form" disabled={isSaving}>
            {isSaving ? 'Saving…' : schedule ? 'Save changes' : 'Create rotation'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { OnCallScheduleDialog };

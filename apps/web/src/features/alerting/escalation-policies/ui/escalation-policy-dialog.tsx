'use client';

import {
  ArrowDown,
  ArrowUp,
  CheckCheck,
  Clock,
  Plus,
  Repeat,
  Route,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  escalationTargetVariantLabel,
  escalationTargetVariantOptions,
  type CreateEscalationPolicyPayload,
  type EscalationPolicy,
  type EscalationTargetVariant,
} from '@/entities/escalation-policy';
import type { NotificationConfig } from '@/entities/notification';
import type { NotificationRule } from '@/entities/notification-rule';
import type { OnCallSchedule } from '@/entities/on-call-schedule';
import { cn } from '@/shared/lib/utils';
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
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@statter/ui/components/select';
import { Switch } from '@statter/ui/components/switch';
import { notificationName, pluralize } from '../../shared/lib/describe';
import {
  AlertingPreviewCard,
  PreviewBadge,
  PreviewRow,
} from '../../shared/ui/alerting-preview-card';
import { AlertingScene } from '../../shared/ui/alerting-scene';
import { FieldError, FormSection } from '../../shared/ui/form-section';
import { useEscalationPolicyForm } from '../model/use-escalation-policy-form';

interface EscalationPolicyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  policy?: EscalationPolicy | null;
  policies: EscalationPolicy[];
  rules: NotificationRule[];
  notifications: NotificationConfig[];
  schedules: OnCallSchedule[];
  onSubmit: (payload: CreateEscalationPolicyPayload) => Promise<unknown>;
  isSaving: boolean;
}

const targetVariantHint: Record<EscalationTargetVariant, string> = {
  notification: 'A fixed channel, like #ops in Slack or a PagerDuty service.',
  on_call: 'The person holding the pager in a rotation at that moment.',
  all_members: 'Every member of the workspace, by email.',
};

const EscalationPolicyDialog = ({
  open,
  onOpenChange,
  policy = null,
  policies,
  rules,
  notifications,
  schedules,
  onSubmit,
  isSaving,
}: EscalationPolicyDialogProps) => {
  const {
    form,
    patch,
    patchTier,
    patchTarget,
    addTier,
    removeTier,
    moveTier,
    addTarget,
    removeTarget,
    offsets,
    errors,
    handleSubmit,
    preview,
  } = useEscalationPolicyForm({
    open,
    policy,
    policies,
    rules,
    notifications,
    schedules,
    onSubmit,
    onOpenChange,
  });

  // Base UI's Select renders the raw value unless it is given a value→label map.
  const notificationLabels = Object.fromEntries(
    notifications.map((notification) => [notification.id, notificationName(notification)])
  );
  const scheduleLabels = Object.fromEntries(
    schedules.map((schedule) => [schedule.id, schedule.name])
  );
  const isVariantAvailable = (variant: EscalationTargetVariant) =>
    variant === 'notification'
      ? notifications.length > 0
      : variant === 'on_call'
        ? schedules.length > 0
        : true;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{policy ? 'Edit escalation policy' : 'New escalation policy'}</DialogTitle>
          <DialogDescription>
            A ladder for unanswered incidents: step 1 is notified first, and each next step only if
            nobody has acknowledged by then. Acknowledging stops the ladder.
          </DialogDescription>
        </DialogHeader>

        <form
          id="escalation-policy-form"
          onSubmit={handleSubmit}
          noValidate
          className="grid gap-x-6 gap-y-5 px-6 py-5 md:grid-cols-[minmax(0,1fr)_20rem]"
        >
          <div className="flex min-w-0 flex-col gap-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <FieldLabel htmlFor="policy-name">Name</FieldLabel>
                <Input
                  id="policy-name"
                  value={form.name}
                  onChange={(event) => patch({ name: event.target.value })}
                  placeholder="Production paging"
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? 'policy-name-error' : undefined}
                  autoFocus
                />
                <FieldError id="policy-name-error">{errors.name}</FieldError>
              </div>
              <div className="flex flex-col gap-1.5">
                <FieldLabel htmlFor="policy-description">
                  Description <span className="font-normal text-muted-foreground">(optional)</span>
                </FieldLabel>
                <Input
                  id="policy-description"
                  value={form.description}
                  onChange={(event) => patch({ description: event.target.value })}
                  placeholder="For anything customer-facing"
                />
              </div>
            </div>

            <FormSection
              title="Steps"
              description="Who is notified, and how long to wait after the previous step. Step 1’s wait counts from when the incident opens."
              aside={
                <Button type="button" size="sm" variant="outline" onClick={addTier}>
                  <Plus />
                  Add step
                </Button>
              }
            >
              <ol className="flex flex-col gap-2">
                {form.tiers.map((tier, tierIndex) => {
                  const error = errors.tiers[tierIndex];
                  return (
                    <li
                      key={tierIndex}
                      className={cn(
                        'flex flex-col gap-3 rounded-lg border bg-card p-3',
                        error ? 'border-destructive/50' : 'border-border'
                      )}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground tabular-nums">
                          {tierIndex + 1}
                        </span>
                        <label
                          htmlFor={`tier-delay-${tierIndex}`}
                          className="text-xs text-muted-foreground"
                        >
                          {tierIndex === 0
                            ? 'Wait after the incident opens'
                            : `Wait after step ${tierIndex}`}
                        </label>
                        <div className="flex items-center gap-1.5">
                          <Input
                            id={`tier-delay-${tierIndex}`}
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={1440}
                            className="h-7 w-20"
                            value={Number.isNaN(tier.delayMinutes) ? '' : tier.delayMinutes}
                            onChange={(event) =>
                              patchTier(tierIndex, { delayMinutes: event.target.valueAsNumber })
                            }
                            aria-invalid={Boolean(error)}
                          />
                          <span className="text-xs text-muted-foreground">min</span>
                        </div>
                        <span className="text-xs text-muted-foreground/80 tabular-nums">
                          <Clock className="mr-1 inline size-3" aria-hidden />
                          {offsets[tierIndex] === 0
                            ? 'right away'
                            : `at +${offsets[tierIndex]} min`}
                        </span>

                        <div className="ml-auto flex items-center">
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            aria-label={`Move step ${tierIndex + 1} up`}
                            disabled={tierIndex === 0}
                            onClick={() => moveTier(tierIndex, -1)}
                          >
                            <ArrowUp />
                          </Button>
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            aria-label={`Move step ${tierIndex + 1} down`}
                            disabled={tierIndex === form.tiers.length - 1}
                            onClick={() => moveTier(tierIndex, 1)}
                          >
                            <ArrowDown />
                          </Button>
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            className="text-muted-foreground hover:text-destructive"
                            aria-label={`Remove step ${tierIndex + 1}`}
                            disabled={form.tiers.length === 1}
                            onClick={() => removeTier(tierIndex)}
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2 sm:pl-8">
                        {tier.targets.map((target, targetIndex) => (
                          <div key={targetIndex} className="flex flex-wrap items-center gap-2">
                            <Select
                              items={escalationTargetVariantLabel}
                              value={target.variant}
                              onValueChange={(value) =>
                                patchTarget(tierIndex, targetIndex, {
                                  variant: value as EscalationTargetVariant,
                                  notificationId: undefined,
                                  scheduleId: undefined,
                                })
                              }
                            >
                              <SelectTrigger
                                size="sm"
                                className="w-full sm:w-52"
                                aria-label="Who to notify"
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectGroup>
                                  {escalationTargetVariantOptions.map((variant) => (
                                    <SelectItem
                                      key={variant}
                                      value={variant}
                                      disabled={!isVariantAvailable(variant)}
                                    >
                                      <span className="flex flex-col">
                                        <span>{escalationTargetVariantLabel[variant]}</span>
                                        <span className="text-xs text-muted-foreground">
                                          {isVariantAvailable(variant)
                                            ? targetVariantHint[variant]
                                            : variant === 'on_call'
                                              ? 'Create a rotation in the On-call tab first.'
                                              : 'Connect a channel on the Notifications page first.'}
                                        </span>
                                      </span>
                                    </SelectItem>
                                  ))}
                                </SelectGroup>
                              </SelectContent>
                            </Select>

                            {target.variant === 'notification' ? (
                              <Select
                                items={notificationLabels}
                                value={target.notificationId ?? ''}
                                onValueChange={(value) =>
                                  patchTarget(tierIndex, targetIndex, {
                                    notificationId: value ?? undefined,
                                  })
                                }
                              >
                                <SelectTrigger
                                  size="sm"
                                  className="min-w-0 flex-1"
                                  aria-label="Channel"
                                  aria-invalid={Boolean(error) && !target.notificationId}
                                >
                                  <SelectValue placeholder="Pick a channel" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectGroup>
                                    {notifications.map((notification) => (
                                      <SelectItem key={notification.id} value={notification.id}>
                                        {notificationName(notification)}
                                      </SelectItem>
                                    ))}
                                  </SelectGroup>
                                </SelectContent>
                              </Select>
                            ) : null}

                            {target.variant === 'on_call' ? (
                              <Select
                                items={scheduleLabels}
                                value={target.scheduleId ?? ''}
                                onValueChange={(value) =>
                                  patchTarget(tierIndex, targetIndex, {
                                    scheduleId: value ?? undefined,
                                  })
                                }
                              >
                                <SelectTrigger
                                  size="sm"
                                  className="min-w-0 flex-1"
                                  aria-label="Rotation"
                                  aria-invalid={Boolean(error) && !target.scheduleId}
                                >
                                  <SelectValue placeholder="Pick a rotation" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectGroup>
                                    {schedules.map((schedule) => (
                                      <SelectItem key={schedule.id} value={schedule.id}>
                                        {schedule.name}
                                      </SelectItem>
                                    ))}
                                  </SelectGroup>
                                </SelectContent>
                              </Select>
                            ) : null}

                            {target.variant === 'all_members' ? <span className="flex-1" /> : null}

                            <Button
                              type="button"
                              size="icon-sm"
                              variant="ghost"
                              className="text-muted-foreground hover:text-destructive"
                              aria-label="Remove target"
                              disabled={tier.targets.length === 1}
                              onClick={() => removeTarget(tierIndex, targetIndex)}
                            >
                              <X />
                            </Button>
                          </div>
                        ))}

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Button
                            type="button"
                            size="xs"
                            variant="ghost"
                            className="text-muted-foreground"
                            onClick={() => addTarget(tierIndex)}
                          >
                            <Plus />
                            Also notify…
                          </Button>
                          <FieldError id={`tier-error-${tierIndex}`}>{error}</FieldError>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </FormSection>

            <FormSection title="Options">
              <div className="flex flex-col gap-1.5">
                <FieldLabel
                  htmlFor="policy-repeat"
                  hint="If the last step passes and still nobody acknowledged, start again from step 1 this many times. 0 stops after the last step."
                >
                  Repeat the whole ladder
                </FieldLabel>
                <div className="flex items-center gap-2">
                  <Input
                    id="policy-repeat"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={10}
                    className="w-20"
                    value={Number.isNaN(form.repeatTimes) ? '' : form.repeatTimes}
                    onChange={(event) => patch({ repeatTimes: event.target.valueAsNumber })}
                    aria-invalid={Boolean(errors.repeat)}
                    aria-describedby={errors.repeat ? 'policy-repeat-error' : undefined}
                  />
                  <span className="text-xs text-muted-foreground">more times (0–10)</span>
                </div>
                <FieldError id="policy-repeat-error">{errors.repeat}</FieldError>
              </div>

              <label className="flex items-center justify-between gap-4 text-sm">
                <span>
                  <span className="block font-medium">Workspace default</span>
                  <span className="block text-xs text-muted-foreground">
                    Used for SEV-1 and SEV-2 incidents whose rule doesn’t name a policy. Only one
                    policy can be the default.
                  </span>
                </span>
                <Switch
                  checked={form.isDefault}
                  onCheckedChange={(checked) => patch({ isDefault: checked })}
                />
              </label>
            </FormSection>
          </div>

          <aside className="flex flex-col gap-4 md:sticky md:top-0 md:self-start">
            <AlertingPreviewCard
              scene={<AlertingScene variant="policy" {...preview.scene} className="px-2 pt-8" />}
              badges={
                preview.isDefault ? (
                  <PreviewBadge>
                    <Star className="size-3.5" aria-hidden />
                    Default
                  </PreviewBadge>
                ) : null
              }
              title={preview.name}
              placeholder="Untitled policy"
              subtitle={preview.description || 'If nobody acknowledges the incident…'}
            >
              {preview.timeline.map((step, index) => (
                <PreviewRow key={index} icon={Clock}>
                  <span className="text-foreground/80">{step.when}</span> — notify {step.who}
                </PreviewRow>
              ))}
              <PreviewRow icon={Repeat}>
                {preview.repeatTimes > 0
                  ? `Then starts over, ${pluralize(preview.repeatTimes, 'more time')} (each round takes ${preview.span}).`
                  : `Then stops — the last step goes out after ${preview.span}.`}
              </PreviewRow>
              <PreviewRow icon={CheckCheck}>
                Acknowledging the incident stops the ladder at once.
              </PreviewRow>
              {preview.replacesDefault ? (
                <PreviewRow icon={Star} tone="warning">
                  Replaces “{preview.replacesDefault}” as the workspace default.
                </PreviewRow>
              ) : null}
              {policy ? (
                <PreviewRow icon={Route}>
                  {preview.usedBy.length
                    ? `Used by ${pluralize(preview.usedBy.length, 'rule')}: ${preview.usedBy.join(', ')}`
                    : preview.isDefault
                      ? 'No rule names it — it runs as the default.'
                      : 'No rule uses it yet — pick it in a notification rule.'}
                </PreviewRow>
              ) : null}
            </AlertingPreviewCard>
          </aside>
        </form>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="escalation-policy-form" disabled={isSaving}>
            {isSaving ? 'Saving…' : policy ? 'Save changes' : 'Create policy'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { EscalationPolicyDialog };

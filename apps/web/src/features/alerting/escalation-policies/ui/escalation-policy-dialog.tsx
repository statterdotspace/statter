'use client';

import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  escalationTargetVariantLabel,
  escalationTargetVariantOptions,
  type CreateEscalationPolicyPayload,
  type EscalationPolicy,
  type EscalationTarget,
  type EscalationTargetVariant,
  type EscalationTier,
} from '@/entities/escalation-policy';
import { notificationChannelLabel, type NotificationConfig } from '@/entities/notification';
import type { OnCallSchedule } from '@/entities/on-call-schedule';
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
import { Label } from '@statter/ui/components/label';
import { FieldLabel } from '@statter/ui/components/field-label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@statter/ui/components/select';
import { Switch } from '@statter/ui/components/switch';
import { SelectGroup } from '@statter/ui/components';

interface EscalationPolicyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  policy?: EscalationPolicy | null;
  notifications: NotificationConfig[];
  schedules: OnCallSchedule[];
  onSubmit: (payload: CreateEscalationPolicyPayload) => Promise<unknown>;
  isSaving: boolean;
}

interface FormState {
  name: string;
  description: string;
  isDefault: boolean;
  repeatTimes: number;
  tiers: EscalationTier[];
}

/** A fresh ladder starts with one immediate tier, which is the common case. */
const emptyForm = (): FormState => ({
  name: '',
  description: '',
  isDefault: false,
  repeatTimes: 0,
  tiers: [{ order: 1, delayMinutes: 0, targets: [{ variant: 'notification' }] }],
});

const toForm = (policy: EscalationPolicy): FormState => ({
  name: policy.name,
  description: policy.description ?? '',
  isDefault: policy.isDefault,
  repeatTimes: policy.repeatTimes,
  tiers: policy.tiers.length
    ? [...policy.tiers].sort((a, b) => a.order - b.order)
    : emptyForm().tiers,
});

const EscalationPolicyDialog = ({
  open,
  onOpenChange,
  policy,
  notifications,
  schedules,
  onSubmit,
  isSaving,
}: EscalationPolicyDialogProps) => {
  const [form, setForm] = useState<FormState>(emptyForm);

  useEffect(() => {
    if (!open) return;
    setForm(policy ? toForm(policy) : emptyForm());
  }, [open, policy]);

  const patch = (values: Partial<FormState>) => setForm((current) => ({ ...current, ...values }));

  // Base UI's Select renders the raw value unless it is given a value→label map.
  const notificationLabels = Object.fromEntries(
    notifications.map((notification) => [
      notification.id,
      notification.name ?? notificationChannelLabel(notification.channel),
    ])
  );
  const scheduleLabels = Object.fromEntries(
    schedules.map((schedule) => [schedule.id, schedule.name])
  );

  const patchTier = (index: number, values: Partial<EscalationTier>) =>
    patch({
      tiers: form.tiers.map((tier, position) =>
        position === index ? { ...tier, ...values } : tier
      ),
    });

  const patchTarget = (tierIndex: number, targetIndex: number, values: Partial<EscalationTarget>) =>
    patchTier(tierIndex, {
      targets: form.tiers[tierIndex].targets.map((target, position) =>
        position === targetIndex ? { ...target, ...values } : target
      ),
    });

  const addTier = () =>
    patch({
      tiers: [
        ...form.tiers,
        {
          // Orders must be unique, so the new rung goes after the current last.
          order: Math.max(0, ...form.tiers.map((tier) => tier.order)) + 1,
          delayMinutes: 5,
          targets: [{ variant: 'notification' }],
        },
      ],
    });

  const removeTier = (index: number) =>
    patch({ tiers: form.tiers.filter((_, position) => position !== index) });

  const addTarget = (tierIndex: number) =>
    patchTier(tierIndex, {
      targets: [...form.tiers[tierIndex].targets, { variant: 'notification' }],
    });

  const removeTarget = (tierIndex: number, targetIndex: number) =>
    patchTier(tierIndex, {
      targets: form.tiers[tierIndex].targets.filter((_, position) => position !== targetIndex),
    });

  const handleSubmit = async () => {
    await onSubmit({
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      isDefault: form.isDefault,
      repeatTimes: form.repeatTimes,
      tiers: form.tiers,
    });
    onOpenChange(false);
  };

  // Every rung must reach something, or the ladder has a silent step.
  const tiersAreComplete = form.tiers.every(
    (tier) =>
      tier.targets.length > 0 &&
      tier.targets.every(
        (target) =>
          target.variant === 'all_members' ||
          (target.variant === 'notification' && target.notificationId) ||
          (target.variant === 'on_call' && target.scheduleId)
      )
  );

  const canSubmit = form.name.trim().length > 0 && form.tiers.length > 0 && tiersAreComplete;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{policy ? 'Edit escalation policy' : 'New escalation policy'}</DialogTitle>
          <DialogDescription>
            Each tier fires only if the previous one stayed silent. The whole chain stops the moment
            anyone acknowledges the incident.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 px-6 py-5">
          <div className="space-y-1.5">
            <FieldLabel
              htmlFor="policy-name"
              hint="A name for this escalation policy, referenced by routing rules."
            >
              Name
            </FieldLabel>
            <Input
              id="policy-name"
              value={form.name}
              onChange={(event) => patch({ name: event.target.value })}
              placeholder="Production paging"
            />
          </div>

          <div className="space-y-1.5">
            <FieldLabel
              htmlFor="policy-description"
              hint="Optional notes about when this policy should be used."
            >
              Description
            </FieldLabel>
            <Input
              id="policy-description"
              value={form.description}
              onChange={(event) => patch({ description: event.target.value })}
              placeholder="Used for anything customer-facing"
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <FieldLabel hint="The rungs of the ladder. Each tier fires only if the previous one went unacknowledged.">
                Tiers
              </FieldLabel>
              <Button size="sm" variant="outline" onClick={addTier}>
                <Plus className="mr-1.5 size-3.5" />
                Add tier
              </Button>
            </div>

            {form.tiers.map((tier, tierIndex) => (
              <div key={tierIndex} className="space-y-3 rounded-lg border border-neutral-200 p-3">
                <div className="flex flex-wrap items-end gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Tier</Label>
                    <Input
                      type="number"
                      min={1}
                      className="w-20"
                      value={tier.order}
                      onChange={(event) =>
                        patchTier(tierIndex, { order: Number(event.target.value) })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Delay after previous tier</Label>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        min={0}
                        max={1440}
                        className="w-24"
                        value={tier.delayMinutes}
                        onChange={(event) =>
                          patchTier(tierIndex, { delayMinutes: Number(event.target.value) })
                        }
                      />
                      <span className="text-sm text-neutral-500">min</span>
                    </div>
                  </div>

                  {form.tiers.length > 1 ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="ml-auto text-rose-600 hover:text-rose-700"
                      onClick={() => removeTier(tierIndex)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  ) : null}
                </div>

                <div className="space-y-2">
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
                        <SelectTrigger size="sm" className="w-[200px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {escalationTargetVariantOptions.map((variant) => (
                              <SelectItem key={variant} value={variant}>
                                {escalationTargetVariantLabel[variant]}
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
                          <SelectTrigger size="sm" className="w-[220px]">
                            <SelectValue placeholder="Pick a channel" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              {notifications.map((notification) => (
                                <SelectItem key={notification.id} value={notification.id}>
                                  {notification.name ??
                                    notificationChannelLabel(notification.channel)}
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
                            patchTarget(tierIndex, targetIndex, { scheduleId: value ?? undefined })
                          }
                        >
                          <SelectTrigger size="sm" className="w-[220px]">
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

                      {tier.targets.length > 1 ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-rose-600 hover:text-rose-700"
                          onClick={() => removeTarget(tierIndex, targetIndex)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      ) : null}
                    </div>
                  ))}

                  <Button size="sm" variant="ghost" onClick={() => addTarget(tierIndex)}>
                    <Plus className="mr-1.5 size-3.5" />
                    Add destination
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-4 border-t border-neutral-100 pt-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <FieldLabel
                htmlFor="policy-repeat"
                hint="How many times to walk the whole ladder again if nobody ever acknowledges. 0 means give up."
              >
                Repeat the chain
              </FieldLabel>
              <Input
                id="policy-repeat"
                type="number"
                min={0}
                max={10}
                value={form.repeatTimes}
                onChange={(event) => patch({ repeatTimes: Number(event.target.value) })}
              />
              <p className="text-xs text-neutral-500">
                How many times to walk the ladder again if nobody ever acknowledges. 0 = give up.
              </p>
            </div>

            <label className="flex items-start justify-between gap-4 text-sm">
              <span>
                <span className="block font-medium">Default policy</span>
                <span className="block text-xs text-neutral-500">
                  Used for incidents no rule named a policy for.
                </span>
              </span>
              <Switch
                checked={form.isDefault}
                onCheckedChange={(checked) => patch({ isDefault: checked })}
              />
            </label>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!canSubmit || isSaving}>
            {isSaving ? 'Saving…' : policy ? 'Save changes' : 'Create policy'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { EscalationPolicyDialog };

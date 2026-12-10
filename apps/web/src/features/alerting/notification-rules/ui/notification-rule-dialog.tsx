'use client';

import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@statter/ui/components/empty';

import { Bell } from 'lucide-react';

import { useEffect, useState } from 'react';
import {
  incidentSeverityLabel,
  incidentSeverityOptions,
  incidentTriggerLabel,
  incidentTriggerOptions,
  type IncidentSeverity,
  type IncidentTrigger,
} from '@/entities/incident';
import { monitorEnvironmentLabel, monitorEnvironmentOptions } from '@/entities/monitor';
import type { MonitorEnvironment } from '@/entities/monitor';
import {
  notificationChannelLabel,
  notificationTargetSummary,
  type NotificationConfig,
} from '@/entities/notification';
import type { EscalationPolicy } from '@/entities/escalation-policy';
import type { IntegrationTarget } from '@/entities/integration';
import type { CreateNotificationRulePayload, NotificationRule } from '@/entities/notification-rule';
import { Button } from '@statter/ui/components/button';
import { Checkbox } from '@statter/ui/components/checkbox';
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
import { TagPicker } from '@/features/tag';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@statter/ui/components/select';
import { Switch } from '@statter/ui/components/switch';
import { MultiSelect } from '@statter/ui/components/multi-select';
import { integrationProviderMeta } from '@/entities/integration';
import { SelectGroup } from '@statter/ui/components';

/** The select cannot hold an empty value, so "no ladder" needs a sentinel. */
const NO_POLICY = '__none__';

interface NotificationRuleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Absent when creating. */
  rule?: NotificationRule | null;
  notifications: NotificationConfig[];
  integrationTargets: IntegrationTarget[];
  policies: EscalationPolicy[];
  onSubmit: (payload: CreateNotificationRulePayload) => Promise<unknown>;
  isSaving: boolean;
}

interface FormState {
  name: string;
  enabled: boolean;
  order: number;
  severities: IncidentSeverity[];
  environments: MonitorEnvironment[];
  triggers: IncidentTrigger[];
  tags: string[];
  notificationIds: string[];
  integrationTargetIds: string[];
  escalationPolicyId: string;
  continueEvaluating: boolean;
}

const emptyForm = (): FormState => ({
  name: '',
  enabled: true,
  order: 0,
  severities: [],
  environments: [],
  triggers: [],
  tags: [],
  notificationIds: [],
  integrationTargetIds: [],
  escalationPolicyId: NO_POLICY,
  continueEvaluating: false,
});

const toForm = (rule: NotificationRule): FormState => ({
  name: rule.name,
  enabled: rule.enabled,
  order: rule.order,
  severities: rule.conditions.severities ?? [],
  environments: rule.conditions.environments ?? [],
  triggers: rule.conditions.triggers ?? [],
  tags: rule.conditions.tags ?? [],
  notificationIds: rule.notificationIds,
  integrationTargetIds: rule.integrationTargetIds ?? [],
  escalationPolicyId: rule.escalationPolicyId ?? NO_POLICY,
  continueEvaluating: rule.continueEvaluating,
});

/** Adds or removes one value from a multi-select list. */
const toggle = <T,>(list: T[], value: T): T[] =>
  list.includes(value) ? list.filter((entry) => entry !== value) : [...list, value];

const NotificationRuleDialog = ({
  open,
  onOpenChange,
  rule,
  notifications,
  integrationTargets,
  policies,
  onSubmit,
  isSaving,
}: NotificationRuleDialogProps) => {
  const [form, setForm] = useState<FormState>(emptyForm);

  useEffect(() => {
    if (!open) return;
    setForm(rule ? toForm(rule) : emptyForm());
  }, [open, rule]);

  const patch = (values: Partial<FormState>) => setForm((current) => ({ ...current, ...values }));

  const isIssueOnly = form.notificationIds.length === 0 && form.integrationTargetIds.length > 0;

  const handleSubmit = async () => {
    await onSubmit({
      name: form.name.trim(),
      enabled: form.enabled,
      order: form.order,
      conditions: {
        // An empty list means "don't care", so it is dropped rather than sent.
        severities: form.severities.length ? form.severities : undefined,
        environments: form.environments.length ? form.environments : undefined,
        triggers: form.triggers.length ? form.triggers : undefined,
        tags: form.tags.length ? form.tags : undefined,
      },
      notificationIds: form.notificationIds,
      integrationTargetIds: form.integrationTargetIds,
      escalationPolicyId:
        form.escalationPolicyId === NO_POLICY || isIssueOnly ? null : form.escalationPolicyId,
      continueEvaluating: form.continueEvaluating,
    });
    onOpenChange(false);
  };

  const canSubmit =
    form.name.trim().length > 0 &&
    (form.notificationIds.length > 0 || form.integrationTargetIds.length > 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{rule ? 'Edit routing rule' : 'New routing rule'}</DialogTitle>
          <DialogDescription>
            Rules are evaluated top to bottom and the first match wins, so a broad catch-all belongs
            at the bottom. Leave a condition empty to ignore it.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 px-6 py-5">
          <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
            <div className="space-y-1.5">
              <FieldLabel
                htmlFor="rule-name"
                hint="A name for this routing rule, shown in the rules list."
              >
                Name
              </FieldLabel>
              <Input
                id="rule-name"
                value={form.name}
                onChange={(event) => patch({ name: event.target.value })}
                placeholder="Payments outage → on-call"
              />
            </div>
            <div className="space-y-1.5">
              <FieldLabel
                htmlFor="rule-order"
                hint="Evaluation order. Rules run from lowest to highest and the first match wins."
              >
                Order
              </FieldLabel>
              <Input
                id="rule-order"
                type="number"
                min={0}
                value={form.order}
                onChange={(event) => patch({ order: Number(event.target.value) })}
              />
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-xs font-medium text-neutral-500 uppercase tracking-wide">
              Severity
            </legend>
            <div className="flex flex-wrap gap-3">
              {incidentSeverityOptions.map((severity) => (
                <label key={severity} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={form.severities.includes(severity)}
                    onCheckedChange={() => patch({ severities: toggle(form.severities, severity) })}
                  />
                  {incidentSeverityLabel[severity]}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="text-xs font-medium text-neutral-500 uppercase tracking-wide">
              Environment
            </legend>
            <div className="flex flex-wrap gap-3">
              {monitorEnvironmentOptions.map((environment) => (
                <label key={environment} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={form.environments.includes(environment)}
                    onCheckedChange={() =>
                      patch({ environments: toggle(form.environments, environment) })
                    }
                  />
                  {monitorEnvironmentLabel[environment]}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="text-xs font-medium text-neutral-500 uppercase tracking-wide">
              Trigger
            </legend>
            <div className="flex flex-wrap gap-3">
              {incidentTriggerOptions.map((trigger) => (
                <label key={trigger} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={form.triggers.includes(trigger)}
                    onCheckedChange={() => patch({ triggers: toggle(form.triggers, trigger) })}
                  />
                  {incidentTriggerLabel[trigger]}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="space-y-1.5">
            <FieldLabel
              htmlFor="rule-tags"
              hint="The rule matches when the monitor carries at least one of these tags."
            >
              Monitor tags
            </FieldLabel>
            <TagPicker
              id="rule-tags"
              value={form.tags}
              onChange={(next) => patch({ tags: next })}
            />
            <p className="text-xs text-neutral-500">
              Matches when the monitor carries at least one of them.
            </p>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-xs font-medium text-neutral-500 uppercase tracking-wide">
              Deliver to
            </legend>
            {notifications.length === 0 ? (
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Bell className="size-5" />
                  </EmptyMedia>
                  <EmptyTitle>No destinations yet</EmptyTitle>
                  <EmptyDescription>
                    Connect a notification channel first, then select it as a destination.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {notifications.map((notification) => (
                  <label
                    key={notification.id}
                    className="flex items-start gap-2 rounded-lg border border-neutral-200 p-2.5 text-sm"
                  >
                    <Checkbox
                      className="mt-0.5"
                      checked={form.notificationIds.includes(notification.id)}
                      onCheckedChange={() =>
                        patch({ notificationIds: toggle(form.notificationIds, notification.id) })
                      }
                    />
                    <span className="min-w-0">
                      <span className="block font-medium">
                        {notification.name ?? notificationChannelLabel(notification.channel)}
                      </span>
                      <span className="block truncate text-xs text-neutral-500">
                        {notificationTargetSummary(notification.channel, notification.config)}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            )}
          </fieldset>

          {integrationTargets.length > 0 ? (
            <div className="space-y-1.5">
              <FieldLabel
                htmlFor="rule-integration-targets"
                hint="Matching incidents get an issue in each of these. A rule with only issue targets does not affect notifications."
              >
                File an issue in
              </FieldLabel>
              <MultiSelect
                id="rule-integration-targets"
                options={integrationTargets.map((target) => ({
                  value: target.id,
                  label: target.provider
                    ? `${target.name} · ${integrationProviderMeta[target.provider].name}`
                    : target.name,
                }))}
                value={form.integrationTargetIds}
                onValueChange={(next) => patch({ integrationTargetIds: next })}
                placeholder="No issue tracker"
              />
            </div>
          ) : null}

          {isIssueOnly ? null : (
            <div className="space-y-1.5">
              <FieldLabel hint="The escalation ladder to run when this rule matches, or notify once without escalating.">
                Escalation policy
              </FieldLabel>
              <Select
                items={{
                  [NO_POLICY]: 'Notify once, do not escalate',
                  ...Object.fromEntries(policies.map((policy) => [policy.id, policy.name])),
                }}
                value={form.escalationPolicyId}
                onValueChange={(value) => patch({ escalationPolicyId: value ?? NO_POLICY })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value={NO_POLICY}>Notify once, do not escalate</SelectItem>
                    {policies.map((policy) => (
                      <SelectItem key={policy.id} value={policy.id}>
                        {policy.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-3 border-t border-neutral-100 pt-4">
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <span className="block font-medium">Keep evaluating</span>
                <span className="block text-xs text-neutral-500">
                  Let later rules match too, so one incident fans out.
                </span>
              </span>
              <Switch
                checked={form.continueEvaluating}
                onCheckedChange={(checked) => patch({ continueEvaluating: checked })}
              />
            </label>

            <label className="flex items-center justify-between gap-4 text-sm">
              <span className="font-medium">Enabled</span>
              <Switch
                checked={form.enabled}
                onCheckedChange={(checked) => patch({ enabled: checked })}
              />
            </label>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!canSubmit || isSaving}>
            {isSaving ? 'Saving…' : rule ? 'Save changes' : 'Create rule'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { NotificationRuleDialog };

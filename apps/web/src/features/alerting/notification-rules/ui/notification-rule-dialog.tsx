'use client';

import Link from 'next/link';
import {
  ArrowDownToLine,
  BellRing,
  Filter,
  Layers,
  ListOrdered,
  Plug,
  TriangleAlert,
} from 'lucide-react';
import {
  incidentSeverityLabel,
  incidentSeverityOptions,
  incidentTriggerLabel,
  incidentTriggerOptions,
} from '@/entities/incident';
import { monitorEnvironmentLabel, monitorEnvironmentOptions } from '@/entities/monitor';
import { notificationTargetSummary, type NotificationConfig } from '@/entities/notification';
import type { EscalationPolicy } from '@/entities/escalation-policy';
import type { OnCallSchedule } from '@/entities/on-call-schedule';
import type { IssueTrackerTargetOption } from '@/shared/lib/enterprise-slots';
import type { CreateNotificationRulePayload, NotificationRule } from '@/entities/notification-rule';
import { cn } from '@/shared/lib/utils';
import { StatusDot } from '@/shared/ui/list-meta';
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
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@statter/ui/components/select';
import { Switch } from '@statter/ui/components/switch';
import { MultiSelect } from '@statter/ui/components/multi-select';
import { TagPicker } from '@/features/tag';
import { channelIcon } from '../../shared/lib/channel-icon';
import { notificationName } from '../../shared/lib/describe';
import { alertingStatusMeta } from '../../shared/lib/status';
import { useChannelsHref } from '../../shared/model/use-channels-href';
import {
  AlertingPreviewCard,
  PreviewBadge,
  PreviewRow,
} from '../../shared/ui/alerting-preview-card';
import { AlertingScene } from '../../shared/ui/alerting-scene';
import { ChoiceChip, FieldError, FormSection } from '../../shared/ui/form-section';
import {
  NO_POLICY,
  toggleValue,
  useNotificationRuleForm,
} from '../model/use-notification-rule-form';

interface NotificationRuleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Absent when creating. */
  rule?: NotificationRule | null;
  rules: NotificationRule[];
  notifications: NotificationConfig[];
  integrationTargets: IssueTrackerTargetOption[];
  policies: EscalationPolicy[];
  schedules: OnCallSchedule[];
  onSubmit: (payload: CreateNotificationRulePayload) => Promise<unknown>;
  isSaving: boolean;
}

const NotificationRuleDialog = ({
  open,
  onOpenChange,
  rule = null,
  rules,
  notifications,
  integrationTargets,
  policies,
  schedules,
  onSubmit,
  isSaving,
}: NotificationRuleDialogProps) => {
  const { form, patch, errors, isIssueOnly, defaultPolicy, handleSubmit, preview } =
    useNotificationRuleForm({
      open,
      rule,
      rules,
      notifications,
      policies,
      schedules,
      onSubmit,
      onOpenChange,
    });
  const channelsHref = useChannelsHref();

  const noPolicyLabel = defaultPolicy
    ? `Use the default policy (${defaultPolicy.name})`
    : 'Don’t escalate — notify once';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{rule ? 'Edit notification rule' : 'New notification rule'}</DialogTitle>
          <DialogDescription>
            A rule picks out some incidents and says who hears about them. Rules are checked top to
            bottom; the first one that matches decides.
          </DialogDescription>
        </DialogHeader>

        <form
          id="notification-rule-form"
          onSubmit={handleSubmit}
          noValidate
          className="grid gap-x-6 gap-y-5 px-6 py-5 md:grid-cols-[minmax(0,1fr)_20rem]"
        >
          <div className="flex min-w-0 flex-col gap-6">
            <div className="flex flex-col gap-1.5">
              <FieldLabel htmlFor="rule-name">Name</FieldLabel>
              <Input
                id="rule-name"
                value={form.name}
                onChange={(event) => patch({ name: event.target.value })}
                placeholder="Production outages → on-call"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'rule-name-error' : undefined}
                autoFocus
              />
              <FieldError id="rule-name-error">{errors.name}</FieldError>
            </div>

            <FormSection
              step={1}
              title="When"
              description="Which incidents this rule catches. Leave a group empty to ignore it — leave them all empty to catch every incident."
            >
              <div className="flex flex-col gap-1.5">
                <FieldLabel hint="SEV-1 is the most urgent. Severity comes from the monitor that opened the incident.">
                  Severity
                </FieldLabel>
                <div className="flex flex-wrap gap-1.5">
                  {incidentSeverityOptions.map((severity) => (
                    <ChoiceChip
                      key={severity}
                      checked={form.severities.includes(severity)}
                      onToggle={() => patch({ severities: toggleValue(form.severities, severity) })}
                    >
                      {incidentSeverityLabel[severity]}
                    </ChoiceChip>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <FieldLabel hint="The environment set on the monitor.">Environment</FieldLabel>
                <div className="flex flex-wrap gap-1.5">
                  {monitorEnvironmentOptions.map((environment) => (
                    <ChoiceChip
                      key={environment}
                      checked={form.environments.includes(environment)}
                      onToggle={() =>
                        patch({ environments: toggleValue(form.environments, environment) })
                      }
                    >
                      {monitorEnvironmentLabel[environment]}
                    </ChoiceChip>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <FieldLabel hint="What opened the incident: the monitor going down, responding slower than its latency budget, or its TLS certificate.">
                  Cause
                </FieldLabel>
                <div className="flex flex-wrap gap-1.5">
                  {incidentTriggerOptions.map((trigger) => (
                    <ChoiceChip
                      key={trigger}
                      checked={form.triggers.includes(trigger)}
                      onToggle={() => patch({ triggers: toggleValue(form.triggers, trigger) })}
                    >
                      {incidentTriggerLabel[trigger]}
                    </ChoiceChip>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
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
                  placeholder="Any tag"
                />
              </div>
            </FormSection>

            <FormSection
              step={2}
              title="Notify"
              description="Where the alert goes the moment the incident opens."
              aside={
                notifications.length > 0 ? (
                  <Button
                    size="xs"
                    variant="ghost"
                    nativeButton={false}
                    render={<Link href={channelsHref} />}
                  >
                    <Plug />
                    Manage channels
                  </Button>
                ) : null
              }
            >
              {notifications.length === 0 ? (
                <div className="flex items-start gap-3 rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-500" aria-hidden />
                  <div className="flex flex-col items-start gap-2">
                    <span>
                      There is nothing to notify yet. Connect Slack, email, a webhook or another
                      channel first — it takes a minute.
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      nativeButton={false}
                      render={<Link href={channelsHref} />}
                    >
                      <Plug />
                      Connect a channel
                    </Button>
                  </div>
                </div>
              ) : (
                <div
                  role="group"
                  aria-label="Channels"
                  aria-describedby={errors.destinations ? 'rule-destinations-error' : undefined}
                  className="grid gap-2 sm:grid-cols-2"
                >
                  {notifications.map((notification) => {
                    const Icon = channelIcon[notification.channel];
                    const checked = form.notificationIds.includes(notification.id);
                    return (
                      <label
                        key={notification.id}
                        className={cn(
                          'flex cursor-pointer items-center gap-2.5 rounded-lg border p-2.5 text-sm transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50',
                          checked
                            ? 'border-primary/40 bg-primary/5'
                            : 'border-border hover:bg-muted/50',
                          errors.destinations && 'border-destructive/50'
                        )}
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={() =>
                            patch({
                              notificationIds: toggleValue(form.notificationIds, notification.id),
                            })
                          }
                        />
                        <Icon className="size-4 shrink-0 text-muted-foreground" />
                        <span className="min-w-0">
                          <span className="block truncate font-medium">
                            {notificationName(notification)}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {notification.enabled
                              ? notificationTargetSummary(notification.channel, notification.config)
                              : 'Channel is turned off — it will not deliver'}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
              <FieldError id="rule-destinations-error">{errors.destinations}</FieldError>

              {integrationTargets.length > 0 ? (
                <div className="flex flex-col gap-1.5">
                  <FieldLabel
                    htmlFor="rule-integration-targets"
                    hint="Matching incidents also get an issue in each of these. A rule with only issue trackers does not change who is notified."
                  >
                    Also file an issue in
                  </FieldLabel>
                  <MultiSelect
                    id="rule-integration-targets"
                    options={integrationTargets.map((target) => ({
                      value: target.id,
                      label: target.label,
                    }))}
                    value={form.integrationTargetIds}
                    onValueChange={(next) => patch({ integrationTargetIds: next })}
                    placeholder="No issue tracker"
                  />
                </div>
              ) : null}
            </FormSection>

            <FormSection
              step={3}
              title="Escalate"
              description="If nobody acknowledges the incident, who gets called next."
            >
              {isIssueOnly ? (
                <p className="text-xs text-muted-foreground">
                  A rule that only files issues cannot escalate — pick a channel above to enable
                  escalation.
                </p>
              ) : (
                <div className="flex flex-col gap-1.5">
                  <FieldLabel hint="An escalation policy is a ladder of people and channels, each called after a delay if the incident is still unacknowledged. Set them up in the Escalation tab.">
                    Escalation policy
                  </FieldLabel>
                  <Select
                    items={{
                      [NO_POLICY]: noPolicyLabel,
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
                        <SelectItem value={NO_POLICY}>{noPolicyLabel}</SelectItem>
                        {policies.map((policy) => (
                          <SelectItem key={policy.id} value={policy.id}>
                            {policy.name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  {policies.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No escalation policies yet — create one in the Escalation tab to page people
                      when an alert goes unanswered.
                    </p>
                  ) : null}
                </div>
              )}
            </FormSection>

            <FormSection title="Options">
              <label className="flex items-center justify-between gap-4 text-sm">
                <span>
                  <span className="block font-medium">Keep checking rules below</span>
                  <span className="block text-xs text-muted-foreground">
                    Off: this rule decides alone. On: rules below can match the same incident too,
                    so it reaches more places.
                  </span>
                </span>
                <Switch
                  checked={form.continueEvaluating}
                  onCheckedChange={(checked) => patch({ continueEvaluating: checked })}
                />
              </label>

              <label className="flex items-center justify-between gap-4 text-sm">
                <span>
                  <span className="block font-medium">Active</span>
                  <span className="block text-xs text-muted-foreground">
                    A paused rule is skipped as if it did not exist.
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
              scene={<AlertingScene variant="rule" {...preview.scene} className="px-2 pt-8" />}
              badges={
                <PreviewBadge>
                  <StatusDot
                    meta={preview.enabled ? alertingStatusMeta.active : alertingStatusMeta.paused}
                  />
                </PreviewBadge>
              }
              title={preview.name}
              placeholder="Untitled rule"
              subtitle="What happens when an incident opens"
            >
              <PreviewRow icon={Filter}>
                <span className="text-foreground/80">{preview.conditions}</span>
                {preview.catchAll ? ' — this is a catch-all rule' : ''}
              </PreviewRow>
              <PreviewRow
                icon={BellRing}
                tone={form.notificationIds.length ? 'default' : 'warning'}
              >
                {preview.route}
              </PreviewRow>
              {preview.escalation ? (
                <PreviewRow icon={Layers}>
                  If nobody acknowledges, escalate via{' '}
                  <span className="text-foreground/80">{preview.escalation.name}</span>
                  {preview.escalation.isDefault ? ' (workspace default, SEV-3 skipped)' : ''}:
                  <ol className="mt-1 flex flex-col gap-0.5">
                    {preview.escalation.steps.map((step, index) => (
                      <li key={index} className="truncate" title={step}>
                        {index + 1}. {step}
                      </li>
                    ))}
                  </ol>
                  {preview.escalation.repeatTimes > 0
                    ? `Repeats ${preview.escalation.repeatTimes}× if still unanswered.`
                    : null}
                </PreviewRow>
              ) : !isIssueOnly ? (
                <PreviewRow icon={Layers}>No escalation — the alert is sent once.</PreviewRow>
              ) : null}
              <PreviewRow icon={ArrowDownToLine}>
                {preview.continueEvaluating
                  ? 'Rules below are checked too.'
                  : 'Stops here — rules below are skipped for this incident.'}
              </PreviewRow>
              {preview.position ? (
                <PreviewRow icon={ListOrdered}>{preview.position}</PreviewRow>
              ) : null}
            </AlertingPreviewCard>
          </aside>
        </form>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="notification-rule-form" disabled={isSaving}>
            {isSaving ? 'Saving…' : rule ? 'Save changes' : 'Create rule'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { NotificationRuleDialog };

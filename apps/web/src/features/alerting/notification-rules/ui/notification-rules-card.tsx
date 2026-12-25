'use client';

import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@statter/ui/components/empty';

import { useState } from 'react';
import {
  ArrowDown,
  EllipsisVertical,
  Pencil,
  Plus,
  Route,
  Send,
  Smartphone,
  Trash,
  ListFilter,
} from 'lucide-react';
import {
  incidentSeverityClass,
  incidentSeverityLabel,
  incidentTriggerLabel,
  type IncidentSeverity,
  type IncidentTrigger,
} from '@/entities/incident';
import { monitorEnvironmentLabel } from '@/entities/monitor';
import type { MonitorEnvironment } from '@/entities/monitor';
import {
  notificationChannelLabel,
  type NotificationChannel,
  type NotificationConfig,
} from '@/entities/notification';
import {
  DiscordIcon,
  GoogleChatIcon,
  MailIcon,
  MattermostIcon,
  MicrosoftTeamsIcon,
  OpsGenieIcon,
  PagerDutyIcon,
  RocketChatIcon,
  RootlyIcon,
  SlackIcon,
  SplunkOnCallIcon,
  SquadcastIcon,
  TelegramIcon,
  WebhookIcon,
  ZulipIcon,
} from '@/shared/ui/icons/notifications';
import type { EscalationPolicy } from '@/entities/escalation-policy';
import type { NotificationRule } from '@/entities/notification-rule';
import { cn } from '@/shared/lib/utils';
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
import { ALERTING_ROW_FOCUS_CLASS, alertingRowId } from '../../flow/model/row-id';
import { useNotificationRules } from '../model/use-notification-rules';
import { NotificationRuleDialog } from './notification-rule-dialog';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';

interface NotificationRulesCardProps {
  notifications: NotificationConfig[];
  policies: EscalationPolicy[];
  hideTitle?: boolean;
}

const channelIcon: Record<NotificationChannel, React.ComponentType<{ className?: string }>> = {
  email: MailIcon,
  telegram: TelegramIcon,
  slack: SlackIcon,
  discord: DiscordIcon,
  teams: MicrosoftTeamsIcon,
  google_chat: GoogleChatIcon,
  mattermost: MattermostIcon,
  rocketchat: RocketChatIcon,
  zulip: ZulipIcon,
  webhook: WebhookIcon,
  sms: Smartphone,
  pagerduty: PagerDutyIcon,
  opsgenie: OpsGenieIcon,
  splunk_oncall: SplunkOnCallIcon,
  squadcast: SquadcastIcon,
  rootly: RootlyIcon,
};

interface ConditionChip {
  label: string;
  className: string;
}

const NEUTRAL_CHIP = 'border-transparent bg-neutral-100 text-neutral-700';
const OUTLINE_CHIP = 'border-neutral-200 text-neutral-600';

const conditionChips = (rule: NotificationRule): ConditionChip[] => {
  const chips: ConditionChip[] = [];

  (rule.conditions.severities ?? []).forEach((severity: IncidentSeverity) =>
    chips.push({
      label: incidentSeverityLabel[severity],
      className: incidentSeverityClass[severity],
    })
  );
  (rule.conditions.environments ?? []).forEach((environment: MonitorEnvironment) =>
    chips.push({ label: monitorEnvironmentLabel[environment], className: NEUTRAL_CHIP })
  );
  (rule.conditions.triggers ?? []).forEach((trigger: IncidentTrigger) =>
    chips.push({ label: incidentTriggerLabel[trigger], className: OUTLINE_CHIP })
  );
  (rule.conditions.tags ?? []).forEach((tag) =>
    chips.push({ label: `#${tag}`, className: OUTLINE_CHIP })
  );

  return chips;
};

const NotificationRulesCard = ({
  notifications,
  policies,
  hideTitle = false,
}: NotificationRulesCardProps) => {
  const {
    rules,
    integrationTargets,
    isLoading,
    create,
    update,
    remove,
    test,
    isSaving,
    testingId,
  } = useNotificationRules();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<NotificationRule | null>(null);

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (rule: NotificationRule) => {
    setEditing(rule);
    setDialogOpen(true);
  };

  const nameFor = (notificationId: string) => {
    const found = notifications.find((entry) => entry.id === notificationId);
    if (!found) return 'Deleted channel';
    return found.name ?? notificationChannelLabel(found.channel);
  };

  const channelFor = (notificationId: string): NotificationChannel | null =>
    notifications.find((entry) => entry.id === notificationId)?.channel ?? null;

  return (
    <section className="space-y-4">
      <CardHeader className="px-0">
        <div className="space-y-1">
          {!hideTitle && (
            <CardTitle className="text-base font-semibold text-neutral-900">
              Routing rules
            </CardTitle>
          )}
          <CardDescription>
            Where an incident goes, instead of broadcasting to every channel. Checked top to bottom
            — the first match wins.
          </CardDescription>
        </div>
        <CardAction>
          <Button variant="outline" onClick={openCreate}>
            <Plus className="mr-1.5 size-4" />
            New rule
          </Button>
        </CardAction>
      </CardHeader>

      <CardContent className="space-y-3 px-0">
        {isLoading ? (
          <div className="space-y-2">
            {[0, 1].map((index) => (
              <div key={index} className="h-24 animate-pulse rounded-2xl bg-neutral-100" />
            ))}
          </div>
        ) : rules.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia>
                <EmptyIllustration icon={ListFilter} />
              </EmptyMedia>
              <EmptyTitle>No rules yet</EmptyTitle>
              <EmptyDescription>
                Every incident reaches all enabled channels. Add a rule to start routing.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          rules.map((rule) => {
            const chips = conditionChips(rule);
            const policy = policies.find((entry) => entry.id === rule.escalationPolicyId);

            return (
              <article
                key={rule.id}
                id={alertingRowId('rule', rule.id)}
                className={cn(
                  'group flex items-start gap-3 rounded-2xl border border-border bg-card px-4 py-3 transition-all hover:border-border hover:bg-muted/50 data-disabled:opacity-60',
                  ALERTING_ROW_FOCUS_CLASS
                )}
                data-disabled={!rule.enabled ? '' : undefined}
              >
                <div className="mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground">
                  <Route className="size-5" />
                </div>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-neutral-400">#{rule.order}</span>
                    <span className="break-words text-base leading-tight font-semibold text-foreground">
                      {rule.name}
                    </span>
                    {!rule.enabled ? (
                      <Badge variant="outline" className="border-neutral-200 text-neutral-500">
                        Disabled
                      </Badge>
                    ) : null}
                    {rule.continueEvaluating ? (
                      <Badge
                        variant="outline"
                        className="border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-700 dark:bg-sky-950/50 dark:text-sky-300"
                      >
                        <ArrowDown className="mr-1 size-3" />
                        Keeps evaluating
                      </Badge>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {chips.length === 0 ? (
                      <Badge variant="outline" className={OUTLINE_CHIP}>
                        Any incident
                      </Badge>
                    ) : (
                      chips.map((chip) => (
                        <Badge key={chip.label} variant="outline" className={chip.className}>
                          {chip.label}
                        </Badge>
                      ))
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                    {rule.notificationIds.length === 0 ? (
                      <span className="text-muted-foreground">Sent nowhere</span>
                    ) : (
                      rule.notificationIds.map((id) => {
                        const channel = channelFor(id);
                        const Icon = channel ? channelIcon[channel] : null;

                        return (
                          <span key={id} className="inline-flex items-center gap-1.5">
                            {Icon ? <Icon className="size-4 shrink-0" /> : null}
                            <span>{nameFor(id)}</span>
                          </span>
                        );
                      })
                    )}
                    {policy ? (
                      <span className="text-muted-foreground">· escalates via {policy.name}</span>
                    ) : null}
                  </div>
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
                    <DropdownMenuItem
                      onClick={() => test(rule.id)}
                      disabled={testingId === rule.id}
                    >
                      <Send className="size-3.5" />
                      Send test incident
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => openEdit(rule)}>
                      <Pencil className="size-3.5" />
                      Edit rule
                    </DropdownMenuItem>
                    <DropdownMenuItem variant="destructive" onClick={() => remove(rule.id)}>
                      <Trash className="size-3.5" />
                      Delete rule
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </article>
            );
          })
        )}
      </CardContent>

      <NotificationRuleDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        rule={editing}
        notifications={notifications}
        integrationTargets={integrationTargets}
        policies={policies}
        isSaving={isSaving}
        onSubmit={(payload) => (editing ? update(editing.id, payload) : create(payload))}
      />
    </section>
  );
};

export { NotificationRulesCard };

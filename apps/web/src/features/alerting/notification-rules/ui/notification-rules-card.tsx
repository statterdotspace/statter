'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowUp,
  BellRing,
  CornerDownRight,
  MoreHorizontal,
  Filter,
  ListFilter,
  Pause,
  Pencil,
  Play,
  Plug,
  Plus,
  Send,
  Trash,
} from 'lucide-react';
import type { NotificationConfig } from '@/entities/notification';
import type { EscalationPolicy } from '@/entities/escalation-policy';
import type { NotificationRule } from '@/entities/notification-rule';
import type { OnCallSchedule } from '@/entities/on-call-schedule';
import { cn } from '@/shared/lib/utils';
import { CollapsedList, StatusDot } from '@/shared/ui/list-meta';
import { Button } from '@statter/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@statter/ui/components/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@statter/ui/components/tooltip';
import { ALERTING_ROW_FOCUS_CLASS, alertingRowId } from '../../flow/model/row-id';
import {
  describeConditions,
  describeRuleRoute,
  destinationName,
  isCatchAll,
  pluralize,
} from '../../shared/lib/describe';
import { findShadowingRules, isNotificationRoutingRule } from '../../shared/lib/routing';
import { alertingStatusMeta } from '../../shared/lib/status';
import { useChannelsHref } from '../../shared/model/use-channels-href';
import {
  AlertingEmptyState,
  AlertingListSkeleton,
  AlertingSectionHeader,
} from '../../shared/ui/alerting-section';
import { ConfirmDeleteDialog } from '../../shared/ui/confirm-delete-dialog';
import { useNotificationRules } from '../model/use-notification-rules';
import { NotificationRuleDialog } from './notification-rule-dialog';

interface NotificationRulesCardProps {
  notifications: NotificationConfig[];
  policies: EscalationPolicy[];
  schedules: OnCallSchedule[];
}

const NotificationRulesCard = ({
  notifications,
  policies,
  schedules,
}: NotificationRulesCardProps) => {
  const {
    rules,
    integrationTargets,
    isLoading,
    create,
    update,
    setEnabled,
    move,
    remove,
    test,
    isSaving,
    isMoving,
    isDeleting,
    testingId,
  } = useNotificationRules();
  const channelsHref = useChannelsHref();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<NotificationRule | null>(null);
  const [deleting, setDeleting] = useState<NotificationRule | null>(null);

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (rule: NotificationRule) => {
    setEditing(rule);
    setDialogOpen(true);
  };

  const enabledChannels = notifications.filter((notification) => notification.enabled);
  const hasChannels = notifications.length > 0;
  const shadowing = findShadowingRules(rules);
  // With no enabled catch-all, an incident no rule matched still reaches every enabled channel.
  const fallsThrough = !rules.some(
    (rule) => rule.enabled && isCatchAll(rule.conditions) && isNotificationRoutingRule(rule)
  );

  const newRuleButton = hasChannels ? (
    <Button onClick={openCreate}>
      <Plus />
      New rule
    </Button>
  ) : (
    <Tooltip>
      <TooltipTrigger render={<span tabIndex={0} className="inline-flex" />}>
        <Button disabled>
          <Plus />
          New rule
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        Connect a notification channel first — a rule needs somewhere to send.
      </TooltipContent>
    </Tooltip>
  );

  return (
    <section className="flex flex-col gap-4">
      <AlertingSectionHeader
        title="Notification rules"
        description="Send each incident to the right people instead of every channel. Rules are checked from top to bottom — the first one that matches decides."
        action={newRuleButton}
      />

      {isLoading ? (
        <AlertingListSkeleton />
      ) : rules.length === 0 ? (
        <AlertingEmptyState
          icon={ListFilter}
          accents={[Filter, BellRing, Plus]}
          title="No notification rules yet"
          description={
            hasChannels
              ? `Right now every incident goes to all ${pluralize(enabledChannels.length, 'enabled channel')}. Add a rule to send production outages to on-call and the rest to a quieter channel.`
              : 'Connect a channel first (Slack, email, a webhook…), then come back to decide which incidents go where.'
          }
          action={
            hasChannels ? (
              <Button onClick={openCreate}>
                <Plus />
                Create your first rule
              </Button>
            ) : (
              <Button nativeButton={false} render={<Link href={channelsHref} />}>
                <Plug />
                Connect a channel
              </Button>
            )
          }
        />
      ) : (
        <ol className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-background">
          {rules.map((rule, index) => {
            const blocker = shadowing.get(rule.id);
            const status = !rule.enabled
              ? alertingStatusMeta.paused
              : blocker
                ? alertingStatusMeta.unreachable
                : alertingStatusMeta.active;
            const summary = `${describeConditions(rule.conditions)} → ${describeRuleRoute(rule, notifications, policies)}`;

            return (
              <li
                key={rule.id}
                id={alertingRowId('rule', rule.id)}
                className={cn(
                  'group/row flex min-h-14 items-center gap-3 px-3 py-2 transition-colors hover:bg-muted/40',
                  !rule.enabled && 'bg-muted/20',
                  ALERTING_ROW_FOCUS_CLASS
                )}
              >
                <span
                  className="flex size-5 shrink-0 items-center justify-center rounded border border-border font-mono text-[11px] text-muted-foreground tabular-nums"
                  aria-label={`Checked ${index + 1} of ${rules.length}`}
                >
                  {index + 1}
                </span>

                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => openEdit(rule)}
                      className={cn(
                        'truncate text-left text-sm font-medium text-foreground outline-none hover:underline focus-visible:underline',
                        !rule.enabled && 'text-muted-foreground'
                      )}
                    >
                      {rule.name}
                    </button>
                    {blocker ? (
                      <Tooltip>
                        <TooltipTrigger render={<span className="cursor-help" tabIndex={0} />}>
                          <StatusDot meta={status} />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-xs">
                          “{blocker.name}” above catches every incident and stops. Move this rule
                          above it, or turn on “Keep checking rules below” there.
                        </TooltipContent>
                      </Tooltip>
                    ) : (
                      <StatusDot meta={status} />
                    )}
                  </div>
                  <p className="truncate text-xs text-muted-foreground" title={summary}>
                    {summary}
                  </p>
                </div>

                <div className="hidden max-w-56 shrink-0 md:block">
                  <CollapsedList
                    items={rule.notificationIds.map((id) => destinationName(id, notifications))}
                    visible={2}
                    className="justify-end"
                  />
                </div>

                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        className="shrink-0 text-muted-foreground opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100 focus-visible:opacity-100 data-popup-open:opacity-100 data-popup-open:bg-muted"
                        aria-label={`Actions for ${rule.name}`}
                      />
                    }
                  >
                    <MoreHorizontal />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuItem onClick={() => openEdit(rule)}>
                      <Pencil />
                      Edit
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => test(rule.id)}
                      disabled={testingId === rule.id || rule.notificationIds.length === 0}
                    >
                      <Send />
                      {testingId === rule.id ? 'Sending test…' : 'Send test alert'}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setEnabled(rule.id, !rule.enabled)}>
                      {rule.enabled ? <Pause /> : <Play />}
                      {rule.enabled ? 'Pause' : 'Resume'}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => move(rule.id, -1)}
                      disabled={index === 0 || isMoving}
                    >
                      <ArrowUp />
                      Move up
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => move(rule.id, 1)}
                      disabled={index === rules.length - 1 || isMoving}
                    >
                      <ArrowDown />
                      Move down
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onClick={() => setDeleting(rule)}>
                      <Trash />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            );
          })}

          {fallsThrough ? (
            <li className="flex min-h-11 items-center gap-3 bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
              <span className="flex size-5 shrink-0 items-center justify-center">
                <CornerDownRight className="size-3.5" aria-hidden />
              </span>
              <span>
                <span className="font-medium text-foreground/80">No rule matched?</span> The
                incident still goes to all {pluralize(enabledChannels.length, 'enabled channel')}.
                Add a rule with no conditions at the bottom to control this.
              </span>
            </li>
          ) : null}
        </ol>
      )}

      <NotificationRuleDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        rule={editing}
        rules={rules}
        notifications={notifications}
        integrationTargets={integrationTargets}
        policies={policies}
        schedules={schedules}
        isSaving={isSaving}
        onSubmit={(payload) => (editing ? update(editing.id, payload) : create(payload))}
      />

      <ConfirmDeleteDialog
        open={Boolean(deleting)}
        onOpenChange={(next) => !next && setDeleting(null)}
        title={`Delete “${deleting?.name ?? ''}”?`}
        description="Incidents this rule caught will be checked against the rules below instead — and if none match, they go to every enabled channel."
        confirmLabel="Delete rule"
        isPending={isDeleting}
        onConfirm={() => {
          if (!deleting) return;
          // The hook toasts the error; the dialog stays open so it can be retried.
          remove(deleting.id).then(
            () => setDeleting(null),
            () => undefined
          );
        }}
      />
    </section>
  );
};

export { NotificationRulesCard };

'use client';

import { useState } from 'react';
import {
  BellRing,
  Clock,
  MoreHorizontal,
  Layers,
  Pencil,
  Plus,
  Repeat,
  Star,
  Trash,
  UserRound,
} from 'lucide-react';
import type { EscalationPolicy } from '@/entities/escalation-policy';
import type { NotificationConfig } from '@/entities/notification';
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
  describeTarget,
  describeTierTiming,
  joinAnd,
  pluralize,
  tierOffsets,
} from '../../shared/lib/describe';
import { alertingStatusMeta } from '../../shared/lib/status';
import {
  AlertingEmptyState,
  AlertingListSkeleton,
  AlertingSectionHeader,
} from '../../shared/ui/alerting-section';
import { ConfirmDeleteDialog } from '../../shared/ui/confirm-delete-dialog';
import { useEscalationPolicies } from '../model/use-escalation-policies';
import { EscalationPolicyDialog } from './escalation-policy-dialog';

interface EscalationPoliciesCardProps {
  notifications: NotificationConfig[];
  schedules: OnCallSchedule[];
  rules: NotificationRule[];
}

const EscalationPoliciesCard = ({
  notifications,
  schedules,
  rules,
}: EscalationPoliciesCardProps) => {
  const { policies, isLoading, create, update, remove, isSaving, isDeleting } =
    useEscalationPolicies();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<EscalationPolicy | null>(null);
  const [deleting, setDeleting] = useState<EscalationPolicy | null>(null);

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (policy: EscalationPolicy) => {
    setEditing(policy);
    setDialogOpen(true);
  };

  const rulesUsing = (policyId: string) =>
    rules.filter((rule) => rule.escalationPolicyId === policyId);

  const summaryOf = (policy: EscalationPolicy) => {
    const offsets = tierOffsets(policy);
    return [...policy.tiers]
      .sort((left, right) => left.order - right.order)
      .map(
        (tier, index) =>
          `${describeTierTiming(offsets[index])}: ${joinAnd(
            tier.targets.map((target) => describeTarget(target, notifications, schedules))
          )}`
      )
      .join(' → ');
  };

  const deletingUsers = deleting ? rulesUsing(deleting.id) : [];

  return (
    <section className="flex flex-col gap-4">
      <AlertingSectionHeader
        title="Escalation policies"
        description="What happens when nobody reacts. Each step notifies the next person or channel after a wait, until someone acknowledges the incident."
        action={
          <Button onClick={openCreate}>
            <Plus />
            New policy
          </Button>
        }
      />

      {isLoading ? (
        <AlertingListSkeleton rows={2} />
      ) : policies.length === 0 ? (
        <AlertingEmptyState
          icon={Layers}
          accents={[Clock, UserRound, BellRing]}
          title="No escalation policies yet"
          description="Today an alert is sent once and that’s it. Add a policy like “Slack right away → on-call after 5 min → whole team after 15 min” so an unanswered outage never slips through."
          action={
            <Button onClick={openCreate}>
              <Plus />
              Create your first policy
            </Button>
          }
        />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-background">
          {policies.map((policy) => {
            const users = rulesUsing(policy.id);
            const status = policy.isDefault
              ? alertingStatusMeta.default
              : users.length
                ? alertingStatusMeta.inUse
                : alertingStatusMeta.unused;
            const summary = summaryOf(policy);

            return (
              <li
                key={policy.id}
                id={alertingRowId('policy', policy.id)}
                className={cn(
                  'group/row flex min-h-14 items-center gap-3 px-3 py-2 transition-colors hover:bg-muted/40',
                  ALERTING_ROW_FOCUS_CLASS
                )}
              >
                <span className="flex size-5 shrink-0 items-center justify-center text-muted-foreground">
                  <Layers className="size-3.5" aria-hidden />
                </span>

                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => openEdit(policy)}
                      className="truncate text-left text-sm font-medium text-foreground outline-none hover:underline focus-visible:underline"
                    >
                      {policy.name}
                    </button>
                    {status === alertingStatusMeta.unused ? (
                      <Tooltip>
                        <TooltipTrigger render={<span className="cursor-help" tabIndex={0} />}>
                          <StatusDot meta={status} />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-xs">
                          No rule picks this policy and it isn’t the default, so it never runs.
                        </TooltipContent>
                      </Tooltip>
                    ) : (
                      <StatusDot meta={status} />
                    )}
                    {policy.repeatTimes > 0 ? (
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <Repeat className="size-3" aria-hidden />×{policy.repeatTimes}
                      </span>
                    ) : null}
                  </div>
                  <p className="truncate text-xs text-muted-foreground" title={summary}>
                    {summary}
                  </p>
                </div>

                <div className="hidden max-w-56 shrink-0 items-center gap-1.5 text-xs text-muted-foreground md:flex">
                  {users.length ? (
                    <>
                      <span className="shrink-0">Used by</span>
                      <CollapsedList items={users.map((rule) => rule.name)} visible={1} />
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
                        aria-label={`Actions for ${policy.name}`}
                      />
                    }
                  >
                    <MoreHorizontal />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuItem onClick={() => openEdit(policy)}>
                      <Pencil />
                      Edit
                    </DropdownMenuItem>
                    {!policy.isDefault ? (
                      <DropdownMenuItem
                        onClick={() =>
                          void update(policy.id, { isDefault: true }).catch(() => undefined)
                        }
                      >
                        <Star />
                        Make default
                      </DropdownMenuItem>
                    ) : null}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onClick={() => setDeleting(policy)}>
                      <Trash />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            );
          })}
        </ul>
      )}

      <EscalationPolicyDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        policy={editing}
        policies={policies}
        rules={rules}
        notifications={notifications}
        schedules={schedules}
        isSaving={isSaving}
        onSubmit={(payload) => (editing ? update(editing.id, payload) : create(payload))}
      />

      <ConfirmDeleteDialog
        open={Boolean(deleting)}
        onOpenChange={(next) => !next && setDeleting(null)}
        title={`Delete “${deleting?.name ?? ''}”?`}
        description={
          deletingUsers.length
            ? `${pluralize(deletingUsers.length, 'rule')} (${deletingUsers.map((rule) => rule.name).join(', ')}) still point at this policy — their incidents will stop escalating until you pick another one.`
            : deleting?.isDefault
              ? 'This is the workspace default: SEV-1 and SEV-2 incidents without a policy of their own will stop escalating.'
              : 'Nothing uses this policy, so deleting it changes nothing else.'
        }
        confirmLabel="Delete policy"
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

export { EscalationPoliciesCard };

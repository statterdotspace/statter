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
  BellRing,
  ChevronRight,
  EllipsisVertical,
  Pencil,
  Plus,
  Trash,
  Layers,
} from 'lucide-react';
import {
  escalationTargetVariantLabel,
  type EscalationPolicy,
  type EscalationTarget,
} from '@/entities/escalation-policy';
import { notificationChannelLabel, type NotificationConfig } from '@/entities/notification';
import type { OnCallSchedule } from '@/entities/on-call-schedule';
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
import { useEscalationPolicies } from '../model/use-escalation-policies';
import { EscalationPolicyDialog } from './escalation-policy-dialog';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';

interface EscalationPoliciesCardProps {
  notifications: NotificationConfig[];
  schedules: OnCallSchedule[];
  hideTitle?: boolean;
}

const EscalationPoliciesCard = ({
  notifications,
  schedules,
  hideTitle = false,
}: EscalationPoliciesCardProps) => {
  const { policies, isLoading, create, update, remove, isSaving } = useEscalationPolicies();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<EscalationPolicy | null>(null);

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (policy: EscalationPolicy) => {
    setEditing(policy);
    setDialogOpen(true);
  };

  const describeTarget = (target: EscalationTarget): string => {
    if (target.variant === 'notification') {
      const found = notifications.find((entry) => entry.id === target.notificationId);
      return found ? (found.name ?? notificationChannelLabel(found.channel)) : 'Deleted channel';
    }
    if (target.variant === 'on_call') {
      const found = schedules.find((entry) => entry.id === target.scheduleId);
      return found ? `On-call: ${found.name}` : 'Deleted rotation';
    }
    return escalationTargetVariantLabel.all_members;
  };

  return (
    <section className="space-y-4">
      <CardHeader className="px-0">
        <div className="space-y-1">
          {!hideTitle ? (
            <CardTitle className="text-base font-semibold text-neutral-900">
              Escalation policies
            </CardTitle>
          ) : null}
          <CardDescription>
            Primary, then secondary, then the whole rotation — each tier fires only if the one
            before stayed silent.
          </CardDescription>
        </div>
        <CardAction>
          <Button onClick={openCreate}>
            <Plus className="mr-1.5 size-4" />
            New policy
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
        ) : policies.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia>
                <EmptyIllustration icon={Layers} />
              </EmptyMedia>
              <EmptyTitle>No escalation policies yet</EmptyTitle>
              <EmptyDescription>
                Incidents notify once without escalation. Add a policy to define who gets notified
                next.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          policies.map((policy) => (
            <article
              key={policy.id}
              id={alertingRowId('policy', policy.id)}
              className={cn(
                'group flex items-start gap-3 rounded-2xl border border-border bg-card px-4 py-3 transition-all hover:border-border hover:bg-muted/50',
                ALERTING_ROW_FOCUS_CLASS
              )}
            >
              <div className="mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground">
                <BellRing className="size-5" />
              </div>

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="break-words text-base leading-tight font-semibold text-foreground">
                    {policy.name}
                  </span>
                  {policy.isDefault ? (
                    <Badge
                      variant="outline"
                      className="border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                    >
                      Default
                    </Badge>
                  ) : null}
                  {policy.repeatTimes > 0 ? (
                    <Badge variant="outline" className="border-neutral-200 text-neutral-600">
                      Repeats ×{policy.repeatTimes}
                    </Badge>
                  ) : null}
                </div>

                {policy.description ? (
                  <p className="text-xs text-muted-foreground">{policy.description}</p>
                ) : null}

                <div className="flex flex-wrap items-center gap-1.5">
                  {[...policy.tiers]
                    .sort((left, right) => left.order - right.order)
                    .map((tier, index) => (
                      <span key={tier.order} className="inline-flex items-center gap-1.5">
                        {index > 0 ? (
                          <ChevronRight className="size-3 text-muted-foreground" />
                        ) : null}
                        <Badge variant="outline" className="border-border text-muted-foreground">
                          +{tier.delayMinutes}m · {tier.targets.map(describeTarget).join(', ')}
                        </Badge>
                      </span>
                    ))}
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
                <DropdownMenuContent align="end" className="w-40">
                  <DropdownMenuItem onClick={() => openEdit(policy)}>
                    <Pencil className="size-3.5" />
                    Edit policy
                  </DropdownMenuItem>
                  <DropdownMenuItem variant="destructive" onClick={() => remove(policy.id)}>
                    <Trash className="size-3.5" />
                    Delete policy
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </article>
          ))
        )}
      </CardContent>

      <EscalationPolicyDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        policy={editing}
        notifications={notifications}
        schedules={schedules}
        isSaving={isSaving}
        onSubmit={(payload) => (editing ? update(editing.id, payload) : create(payload))}
      />
    </section>
  );
};

export { EscalationPoliciesCard };

// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import type { NotificationRule } from '@/entities/notification-rule';
import { describeRuleConditions, pluralize } from '@/proprietary/entities/integration';
import type { IntegrationTarget } from '@/proprietary/entities/integration';
import type { StatusDotMeta } from '@/shared/ui/list-meta';

export const targetStatusMeta = {
  routed: { label: 'Routed', dotClass: 'bg-emerald-500', textClass: 'text-muted-foreground' },
  manual: {
    label: 'By hand only',
    dotClass: 'bg-amber-500',
    textClass: 'text-amber-700 dark:text-amber-400',
  },
  disabled: {
    label: 'Disabled',
    dotClass: 'bg-muted-foreground/40',
    textClass: 'text-muted-foreground',
  },
} satisfies Record<string, StatusDotMeta>;

export interface TargetRowView {
  container: string;
  status: StatusDotMeta;
  isRouted: boolean;
  /** Which incidents reach it, in one line. */
  routing: string;
  ruleNames: string[];
  labels: string[];
  /** GitLab could not register the project webhook; state falls back to polling. */
  needsManualWebhook: boolean;
}

/** Everything a target row renders, from the target and the enabled rules that file into it. */
export const describeTargetRow = (
  target: IntegrationTarget,
  rules: NotificationRule[]
): TargetRowView => {
  const isRouted = target.enabled && rules.length > 0;
  const first = rules[0];
  const conditions = first ? describeRuleConditions(first.conditions) : '';

  return {
    container: target.containerName ?? target.containerId,
    status: !target.enabled
      ? targetStatusMeta.disabled
      : isRouted
        ? targetStatusMeta.routed
        : targetStatusMeta.manual,
    isRouted,
    routing: !target.enabled
      ? 'Skipped by rules and hidden from “Create issue”'
      : first
        ? `${conditions.charAt(0).toUpperCase()}${conditions.slice(1)}${
            rules.length > 1 ? ` · +${pluralize(rules.length - 1, 'rule')}` : ''
          }`
        : 'No routing rule — filed only from an incident',
    ruleNames: rules.map((rule) => rule.name),
    labels: target.config.labels ?? [],
    needsManualWebhook: target.provider === 'gitlab' && !target.config.webhookId,
  };
};

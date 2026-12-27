// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { incidentSeverityLabel, incidentTriggerLabel } from '@/entities/incident';
import type { IncidentSeverity } from '@/entities/incident';
import { monitorEnvironmentLabel } from '@/entities/monitor';
import type { NotificationRule, NotificationRuleConditions } from '@/entities/notification-rule';
import type { IntegrationDelivery, IntegrationTargetConfig } from '../model/types';

/**
 * Plain-English pieces the integrations page is written in: the target rows,
 * the target dialog's preview and the setup guide describe the same routing
 * with the same words. (The alerting page has its own copy — the core cannot
 * import proprietary code and vice versa.)
 */

export const pluralize = (count: number, one: string, many = `${one}s`): string =>
  `${count} ${count === 1 ? one : many}`;

const joinOr = (items: string[]): string =>
  items.length <= 1
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} or ${items[items.length - 1]}`;

/** Enabled routing rules that file into this target, in evaluation order. */
export const rulesForTarget = (rules: NotificationRule[], targetId: string): NotificationRule[] =>
  rules
    .filter((rule) => rule.enabled && rule.integrationTargetIds.includes(targetId))
    .sort((left, right) => left.order - right.order);

/** "SEV-1 or SEV-2 incidents in Production on monitors tagged #api"; "every incident". */
export const describeRuleConditions = (conditions: NotificationRuleConditions): string => {
  const severities = (conditions.severities ?? []).map((value) => incidentSeverityLabel[value]);
  const triggers = (conditions.triggers ?? []).map((value) =>
    incidentTriggerLabel[value].toLowerCase()
  );
  const environments = (conditions.environments ?? []).map(
    (value) => monitorEnvironmentLabel[value]
  );
  const tags = (conditions.tags ?? []).map((tag) => `#${tag}`);
  const monitors = conditions.monitorIds?.length ?? 0;

  if (!severities.length && !triggers.length && !environments.length && !tags.length && !monitors) {
    return 'every incident';
  }

  const head = [joinOr(severities), joinOr(triggers)].filter(Boolean).join(' ');
  const parts = [`${head ? `${head} ` : ''}incidents`];
  if (environments.length) parts.push(`in ${joinOr(environments)}`);
  if (tags.length) parts.push(`on monitors tagged ${joinOr(tags)}`);
  if (monitors) parts.push(`on ${pluralize(monitors, 'selected monitor')}`);
  return parts.join(' ');
};

/** What happens to the issue after it is filed, one short phrase each. */
export const describeTargetBehaviour = (
  config: Pick<
    IntegrationTargetConfig,
    'onResolve' | 'syncComments' | 'reuseOpenIssueForMonitor' | 'includeErrorDetails'
  >
): string[] => [
  config.onResolve === 'close' ? 'closed on resolve' : 'commented on resolve',
  ...(config.syncComments ? ['updates mirrored as comments'] : []),
  ...(config.reuseOpenIssueForMonitor ? ['reused while the monitor flaps'] : []),
  ...(config.includeErrorDetails ? ['includes error details'] : []),
];

/** Every label an issue can get: the fixed ones plus the per-severity extras, deduplicated. */
export const targetLabels = (
  labels: string[],
  severityMapping: Partial<Record<IncidentSeverity, string>>
): { always: string[]; bySeverity: { severity: IncidentSeverity; label: string }[] } => ({
  always: [...new Set(labels)],
  bySeverity: (Object.keys(incidentSeverityLabel) as IncidentSeverity[]).flatMap((severity) => {
    const label = severityMapping[severity];
    return label ? [{ severity, label }] : [];
  }),
});

export type IntegrationDeliveryState = IntegrationDelivery['status'] | 'retrying';

/** A pending delivery that has already failed at least once is "retrying", not "queued". */
export const getDeliveryState = (delivery: IntegrationDelivery): IntegrationDeliveryState =>
  delivery.status === 'pending' && delivery.attempts > 0 ? 'retrying' : delivery.status;

/** "github.example.com" from a typed base URL; null while it is not a URL yet. */
export const hostOfUrl = (url: string): string | null => {
  try {
    return new URL(url.trim()).host || null;
  } catch {
    return null;
  }
};

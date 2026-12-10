import { IncidentOrm, MonitorEnvironment, NotificationRuleOrm } from '@statter/database';

/**
 * The monitor attributes routing matches on. Tags are resolved to their names
 * (monitors carry tags through the `monitor_tags` join, not an inline array).
 */
export interface RoutingSubject {
  environment: MonitorEnvironment;
  tags: string[];
}

/**
 * Does this rule apply to this incident?
 *
 * Every condition is a whitelist, and an absent or empty one means "don't
 * care" — so a rule with no conditions at all is the catch-all that teams put
 * at the bottom of the list.
 */
export const ruleMatchesIncident = (
  rule: NotificationRuleOrm,
  incident: Pick<IncidentOrm, 'severity' | 'trigger' | 'monitorId'>,
  subject: RoutingSubject
): boolean => {
  const { conditions } = rule;
  if (!conditions) return true;

  if (conditions.severities?.length && !conditions.severities.includes(incident.severity)) {
    return false;
  }

  if (conditions.triggers?.length && !conditions.triggers.includes(incident.trigger)) {
    return false;
  }

  if (conditions.environments?.length && !conditions.environments.includes(subject.environment)) {
    return false;
  }

  if (conditions.monitorIds?.length && !conditions.monitorIds.includes(incident.monitorId)) {
    return false;
  }

  if (conditions.tags?.length) {
    const monitorTags = subject.tags ?? [];
    const overlaps = conditions.tags.some((tag) => monitorTags.includes(tag));
    if (!overlaps) return false;
  }

  return true;
};

export const isNotificationRoutingRule = (rule: NotificationRuleOrm): boolean =>
  rule.notificationIds.length > 0 || !rule.integrationTargetIds?.length;

export const isIssueTrackerRoutingRule = (rule: NotificationRuleOrm): boolean =>
  (rule.integrationTargetIds?.length ?? 0) > 0;

export const getRoutedIntegrationTargetIds = (
  rules: NotificationRuleOrm[],
  incident: Pick<IncidentOrm, 'severity' | 'trigger' | 'monitorId'>,
  subject: RoutingSubject
): string[] => {
  const matched = selectMatchingRules(rules.filter(isIssueTrackerRoutingRule), incident, subject);
  return [...new Set(matched.flatMap((rule) => rule.integrationTargetIds))];
};

/**
 * Walks the ordered rule list and collects the destinations an incident should
 * reach. The first match wins, unless it is explicitly marked to keep
 * evaluating — that is how one incident fans out to several places.
 */
export const selectMatchingRules = (
  rules: NotificationRuleOrm[],
  incident: Pick<IncidentOrm, 'severity' | 'trigger' | 'monitorId'>,
  subject: RoutingSubject
): NotificationRuleOrm[] => {
  const matched: NotificationRuleOrm[] = [];

  for (const rule of rules) {
    if (!rule.enabled) continue;
    if (!ruleMatchesIncident(rule, incident, subject)) continue;

    matched.push(rule);
    if (!rule.continueEvaluating) break;
  }

  return matched;
};

/**
 * The escalation ladder a routing rule wants armed for this incident, or null
 * to fall back to the workspace default.
 *
 * The first matching rule that names a policy wins — the same first-match-wins
 * order the destinations follow — so a specific rule higher up can override the
 * catch-all beneath it. A rule that matches but names no policy leaves this
 * null, which lets the default ladder take over.
 */
export const getRoutedEscalationPolicyId = (
  rules: NotificationRuleOrm[],
  incident: Pick<IncidentOrm, 'severity' | 'trigger' | 'monitorId'>,
  subject: RoutingSubject
): string | null => {
  const matched = selectMatchingRules(rules.filter(isNotificationRoutingRule), incident, subject);
  return matched.find((rule) => rule.escalationPolicyId)?.escalationPolicyId ?? null;
};

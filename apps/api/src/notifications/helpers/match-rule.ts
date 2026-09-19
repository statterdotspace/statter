import { IncidentOrm, MonitorOrm, NotificationRuleOrm } from '@statter/database';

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
  monitor: Pick<MonitorOrm, 'environment' | 'tags' | 'projectId'>
): boolean => {
  const { conditions } = rule;
  if (!conditions) return true;

  if (conditions.severities?.length && !conditions.severities.includes(incident.severity)) {
    return false;
  }

  if (conditions.triggers?.length && !conditions.triggers.includes(incident.trigger)) {
    return false;
  }

  if (conditions.environments?.length && !conditions.environments.includes(monitor.environment)) {
    return false;
  }

  if (conditions.monitorIds?.length && !conditions.monitorIds.includes(incident.monitorId)) {
    return false;
  }

  if (conditions.projectIds?.length && !conditions.projectIds.includes(monitor.projectId)) {
    return false;
  }

  if (conditions.tags?.length) {
    const monitorTags = monitor.tags ?? [];
    const overlaps = conditions.tags.some((tag) => monitorTags.includes(tag));
    if (!overlaps) return false;
  }

  return true;
};

/**
 * Walks the ordered rule list and collects the destinations an incident should
 * reach. The first match wins, unless it is explicitly marked to keep
 * evaluating — that is how one incident fans out to several places.
 */
export const selectMatchingRules = (
  rules: NotificationRuleOrm[],
  incident: Pick<IncidentOrm, 'severity' | 'trigger' | 'monitorId'>,
  monitor: Pick<MonitorOrm, 'environment' | 'tags' | 'projectId'>
): NotificationRuleOrm[] => {
  const matched: NotificationRuleOrm[] = [];

  for (const rule of rules) {
    if (!rule.enabled) continue;
    if (!ruleMatchesIncident(rule, incident, monitor)) continue;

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
  monitor: Pick<MonitorOrm, 'environment' | 'tags' | 'projectId'>
): string | null => {
  const matched = selectMatchingRules(rules, incident, monitor);
  return matched.find((rule) => rule.escalationPolicyId)?.escalationPolicyId ?? null;
};

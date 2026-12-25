import type { IncidentSeverity, IncidentTrigger } from '@/entities/incident';
import type { MonitorEnvironment } from '@/entities/monitor';
import type { NotificationRule } from '@/entities/notification-rule';
import { isCatchAll } from './describe';

/**
 * The browser-side mirror of the API's routing (`notifications/helpers/match-rule.ts`):
 * every condition is a whitelist, rules run by `order`, the first match wins
 * unless it keeps evaluating. Used to explain the configuration, never to
 * decide delivery — the API stays the source of truth.
 */

export interface SampleIncident {
  severity: IncidentSeverity;
  trigger: IncidentTrigger;
  environment: MonitorEnvironment;
  tags: string[];
}

const sortRules = (rules: NotificationRule[]) =>
  [...rules].sort((left, right) => left.order - right.order);

/** Rules that send notifications (and the "silence" rules with no target at all). */
export const isNotificationRoutingRule = (rule: NotificationRule): boolean =>
  rule.notificationIds.length > 0 || !rule.integrationTargetIds?.length;

export const isIssueRoutingRule = (rule: NotificationRule): boolean =>
  (rule.integrationTargetIds?.length ?? 0) > 0;

export const ruleMatchesSample = (rule: NotificationRule, sample: SampleIncident): boolean => {
  const { conditions } = rule;
  if (conditions.severities?.length && !conditions.severities.includes(sample.severity)) {
    return false;
  }
  if (conditions.triggers?.length && !conditions.triggers.includes(sample.trigger)) return false;
  if (conditions.environments?.length && !conditions.environments.includes(sample.environment)) {
    return false;
  }
  // The sample is "some monitor", so a rule pinned to specific monitors never matches it.
  if (conditions.monitorIds?.length) return false;
  if (conditions.tags?.length && !conditions.tags.some((tag) => sample.tags.includes(tag))) {
    return false;
  }
  return true;
};

export const selectMatchingRules = (
  rules: NotificationRule[],
  sample: SampleIncident
): NotificationRule[] => {
  const matched: NotificationRule[] = [];
  for (const rule of sortRules(rules)) {
    if (!rule.enabled || !ruleMatchesSample(rule, sample)) continue;
    matched.push(rule);
    if (!rule.continueEvaluating) break;
  }
  return matched;
};

/**
 * For each rule, the enabled catch-all above it that stops evaluation — the
 * reason the rule can never match. Notification and issue routing are walked
 * separately, as the API does, so a rule is only unreachable when it is
 * shadowed in every pass it takes part in.
 */
export const findShadowingRules = (rules: NotificationRule[]): Map<string, NotificationRule> => {
  const ordered = sortRules(rules);

  const walk = (predicate: (rule: NotificationRule) => boolean) => {
    const shadowed = new Map<string, NotificationRule>();
    let blocker: NotificationRule | null = null;
    for (const rule of ordered.filter(predicate)) {
      if (blocker) {
        shadowed.set(rule.id, blocker);
        continue;
      }
      if (rule.enabled && !rule.continueEvaluating && isCatchAll(rule.conditions)) blocker = rule;
    }
    return shadowed;
  };

  const notificationPass = walk(isNotificationRoutingRule);
  const issuePass = walk(isIssueRoutingRule);

  const result = new Map<string, NotificationRule>();
  ordered.forEach((rule) => {
    const byNotification = isNotificationRoutingRule(rule) ? notificationPass.get(rule.id) : null;
    const byIssue = isIssueRoutingRule(rule) ? issuePass.get(rule.id) : null;
    const notificationBlocked = !isNotificationRoutingRule(rule) || Boolean(byNotification);
    const issueBlocked = !isIssueRoutingRule(rule) || Boolean(byIssue);
    const blocker = byNotification ?? byIssue;
    if (notificationBlocked && issueBlocked && blocker) result.set(rule.id, blocker);
  });
  return result;
};

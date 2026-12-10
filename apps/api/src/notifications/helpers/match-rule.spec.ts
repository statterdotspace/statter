import {
  IncidentSeverity,
  IncidentTrigger,
  MonitorEnvironment,
  NotificationRuleOrm,
} from '@statter/database';
import {
  getRoutedEscalationPolicyId,
  getRoutedIntegrationTargetIds,
  isNotificationRoutingRule,
  selectMatchingRules,
} from './match-rule';

const rule = (overrides: Partial<NotificationRuleOrm>): NotificationRuleOrm =>
  ({
    id: overrides.name ?? 'rule',
    name: 'rule',
    enabled: true,
    order: 0,
    conditions: {},
    notificationIds: [],
    integrationTargetIds: [],
    escalationPolicyId: null,
    continueEvaluating: false,
    ...overrides,
  }) as NotificationRuleOrm;

const incident = {
  severity: IncidentSeverity.SEV1,
  trigger: IncidentTrigger.AVAILABILITY,
  monitorId: 'monitor-1',
};
const subject = { environment: MonitorEnvironment.PRODUCTION, tags: ['payments'] };

describe('issue tracker routing', () => {
  it('collects targets from matching rules only', () => {
    const rules = [
      rule({
        name: 'sev3',
        conditions: { severities: [IncidentSeverity.SEV3] },
        integrationTargetIds: ['t-sev3'],
        continueEvaluating: true,
      }),
      rule({
        name: 'payments',
        conditions: { tags: ['payments'] },
        integrationTargetIds: ['t-payments'],
        continueEvaluating: true,
      }),
      rule({ name: 'all', integrationTargetIds: ['t-all', 't-payments'] }),
    ];

    expect(getRoutedIntegrationTargetIds(rules, incident, subject)).toEqual([
      't-payments',
      't-all',
    ]);
  });

  it('has no fallback to every target', () => {
    const rules = [
      rule({ conditions: { severities: [IncidentSeverity.SEV3] }, integrationTargetIds: ['t1'] }),
      rule({ notificationIds: ['n1'] }),
    ];

    expect(getRoutedIntegrationTargetIds(rules, incident, subject)).toEqual([]);
  });

  it('skips disabled rules', () => {
    expect(
      getRoutedIntegrationTargetIds(
        [rule({ enabled: false, integrationTargetIds: ['t1'] })],
        incident,
        subject
      )
    ).toEqual([]);
  });

  it('keeps an issue-only rule from swallowing notification routing', () => {
    const issueOnly = rule({ name: 'issues', integrationTargetIds: ['t1'] });
    const notify = rule({ name: 'notify', notificationIds: ['n1'], escalationPolicyId: 'p1' });
    const rules = [issueOnly, notify];

    expect(isNotificationRoutingRule(issueOnly)).toBe(false);
    expect(selectMatchingRules(rules.filter(isNotificationRoutingRule), incident, subject)).toEqual(
      [notify]
    );
    expect(getRoutedEscalationPolicyId(rules, incident, subject)).toBe('p1');
    expect(getRoutedIntegrationTargetIds(rules, incident, subject)).toEqual(['t1']);
  });

  it('routes rules from before issue trackers exactly as before', () => {
    const legacy = rule({ notificationIds: [], integrationTargetIds: [] });

    expect(isNotificationRoutingRule(legacy)).toBe(true);
  });
});

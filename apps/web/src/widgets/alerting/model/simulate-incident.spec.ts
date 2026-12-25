import type { EscalationPolicy } from '@/entities/escalation-policy';
import type { NotificationConfig } from '@/entities/notification';
import type { NotificationRule } from '@/entities/notification-rule';
import { findShadowingRules } from '@/features/alerting/shared/lib/routing';
import { simulateIncident } from './simulate-incident';

const channel = (id: string, name: string, enabled = true): NotificationConfig =>
  ({ id, name, channel: 'slack', enabled, quietHours: null }) as unknown as NotificationConfig;

const rule = (id: string, overrides: Partial<NotificationRule> = {}): NotificationRule => ({
  id,
  workspaceId: 'w',
  name: id,
  enabled: true,
  order: 0,
  conditions: {},
  notificationIds: [],
  integrationTargetIds: [],
  escalationPolicyId: null,
  continueEvaluating: false,
  createdAt: '',
  updatedAt: '',
  ...overrides,
});

const policy = (id: string, overrides: Partial<EscalationPolicy> = {}): EscalationPolicy => ({
  id,
  workspaceId: 'w',
  name: id,
  description: null,
  isDefault: false,
  repeatTimes: 0,
  tiers: [
    { order: 1, delayMinutes: 5, targets: [{ variant: 'notification', notificationId: 'ops' }] },
    { order: 2, delayMinutes: 10, targets: [{ variant: 'all_members' }] },
  ],
  createdAt: '',
  updatedAt: '',
  ...overrides,
});

const notifications = [
  channel('ops', '#ops'),
  channel('mail', 'Email'),
  channel('off', 'Off', false),
];
const sample = {
  severity: 'sev1' as const,
  trigger: 'availability' as const,
  environment: 'production' as const,
  tags: [],
};

const run = (
  rules: NotificationRule[],
  policies: EscalationPolicy[] = [],
  overrides: Partial<typeof sample> = {}
) =>
  simulateIncident({
    sample: { ...sample, ...overrides },
    rules,
    notifications,
    policies,
    schedules: [],
    confirmation: '2 regions',
  });

describe('simulateIncident', () => {
  it('falls back to every enabled channel when no rule matches', () => {
    const result = run([
      rule('staging', { conditions: { environments: ['staging'] }, notificationIds: ['mail'] }),
    ]);
    expect(result.usedFallback).toBe(true);
    expect(result.steps[1].title).toBe('Notify #ops and Email');
  });

  it('stops at the first match unless the rule keeps checking', () => {
    const first = rule('first', { order: 0, notificationIds: ['ops'] });
    const second = rule('second', { order: 1, notificationIds: ['mail'] });
    expect(run([first, second]).steps[1].title).toBe('Notify #ops');
    expect(run([{ ...first, continueEvaluating: true }, second]).steps[1].title).toBe(
      'Notify #ops and Email'
    );
  });

  it('adds up tier delays and uses the default policy when no rule names one', () => {
    const result = run(
      [rule('all', { notificationIds: ['ops'] })],
      [policy('p', { isDefault: true })]
    );
    expect(result.steps.map((step) => step.when)).toEqual([
      'Detection',
      'Right away',
      'After 5 min',
      'After 15 min',
      'Until acknowledged',
    ]);
  });

  it('never escalates SEV-3 through the default policy, but does through a named one', () => {
    const defaultOnly = run(
      [rule('all', { notificationIds: ['ops'] })],
      [policy('p', { isDefault: true })],
      {
        severity: 'sev3',
      }
    );
    expect(defaultOnly.steps[2].title).toBe('No escalation — the alert is sent once');

    const named = run(
      [rule('all', { notificationIds: ['ops'], escalationPolicyId: 'p' })],
      [policy('p')],
      { severity: 'sev3' }
    );
    expect(named.steps[2].when).toBe('After 5 min');
  });
});

describe('findShadowingRules', () => {
  it('flags rules below a catch-all that stops', () => {
    const catchAll = rule('everything', { order: 0, notificationIds: ['ops'] });
    const below = rule('prod', {
      order: 1,
      conditions: { severities: ['sev1'] },
      notificationIds: ['mail'],
    });
    expect(findShadowingRules([catchAll, below]).get('prod')?.id).toBe('everything');
    expect(findShadowingRules([{ ...catchAll, continueEvaluating: true }, below]).size).toBe(0);
    expect(findShadowingRules([{ ...catchAll, enabled: false }, below]).size).toBe(0);
  });
});

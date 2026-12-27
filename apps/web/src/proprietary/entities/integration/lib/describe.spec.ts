// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import type { NotificationRule } from '@/entities/notification-rule';
import type { IntegrationDelivery } from '../model/types';
import {
  describeRuleConditions,
  describeTargetBehaviour,
  getDeliveryState,
  hostOfUrl,
  rulesForTarget,
  targetLabels,
} from './describe';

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

describe('rulesForTarget', () => {
  it('keeps enabled rules that file into the target, in order', () => {
    const rules = [
      rule('late', { order: 2, integrationTargetIds: ['t1'] }),
      rule('off', { enabled: false, integrationTargetIds: ['t1'] }),
      rule('other', { integrationTargetIds: ['t2'] }),
      rule('early', { order: 1, integrationTargetIds: ['t1', 't2'] }),
    ];
    expect(rulesForTarget(rules, 't1').map((entry) => entry.id)).toEqual(['early', 'late']);
  });
});

describe('describeRuleConditions', () => {
  it('calls an empty rule a catch-all', () => {
    expect(describeRuleConditions({})).toBe('every incident');
  });

  it('reads the conditions as one phrase', () => {
    expect(
      describeRuleConditions({
        severities: ['sev1', 'sev2'],
        environments: ['production'],
        tags: ['api'],
        monitorIds: ['m1'],
      })
    ).toBe('SEV-1 or SEV-2 incidents in Production on monitors tagged #api on 1 selected monitor');
  });
});

describe('describeTargetBehaviour', () => {
  it('lists only what is switched on', () => {
    expect(
      describeTargetBehaviour({
        onResolve: 'comment',
        syncComments: false,
        reuseOpenIssueForMonitor: false,
        includeErrorDetails: false,
      })
    ).toEqual(['commented on resolve']);
    expect(
      describeTargetBehaviour({
        onResolve: 'close',
        syncComments: true,
        reuseOpenIssueForMonitor: true,
        includeErrorDetails: true,
      })
    ).toEqual([
      'closed on resolve',
      'updates mirrored as comments',
      'reused while the monitor flaps',
      'includes error details',
    ]);
  });
});

describe('targetLabels', () => {
  it('deduplicates the fixed labels and keeps severity order', () => {
    expect(targetLabels(['incident', 'incident'], { sev3: 'low', sev1: 'p0' })).toEqual({
      always: ['incident'],
      bySeverity: [
        { severity: 'sev1', label: 'p0' },
        { severity: 'sev3', label: 'low' },
      ],
    });
  });
});

describe('getDeliveryState', () => {
  const delivery = (overrides: Partial<IntegrationDelivery>) =>
    ({ status: 'pending', attempts: 0, ...overrides }) as IntegrationDelivery;

  it('tells a retry from a first attempt', () => {
    expect(getDeliveryState(delivery({}))).toBe('pending');
    expect(getDeliveryState(delivery({ attempts: 2 }))).toBe('retrying');
    expect(getDeliveryState(delivery({ status: 'dead', attempts: 5 }))).toBe('dead');
  });
});

describe('hostOfUrl', () => {
  it('reads the host of a typed URL', () => {
    expect(hostOfUrl('https://git.example.com/')).toBe('git.example.com');
    expect(hostOfUrl('git.example')).toBeNull();
  });
});

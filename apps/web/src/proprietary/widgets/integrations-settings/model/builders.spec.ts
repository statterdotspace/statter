// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import type { NotificationRule } from '@/entities/notification-rule';
import type {
  IntegrationCapabilities,
  IntegrationConnection,
  IntegrationTarget,
} from '@/proprietary/entities/integration';
import { buildIntegrationSteps, nextIntegrationStep } from './build-integration-steps';
import { buildProviderCards, connectionStatusMeta } from './build-provider-cards';
import { describeTargetRow } from './describe-target-row';

const connection = (
  id: string,
  overrides: Partial<IntegrationConnection> = {}
): IntegrationConnection => ({
  id,
  workspaceId: 'w',
  provider: 'github',
  name: id,
  status: 'active',
  authVariant: 'github_app',
  appSlug: null,
  groups: [],
  baseUrl: null,
  externalAccountName: null,
  lastError: null,
  lastErrorAt: null,
  createdById: null,
  lastDeliveredAt: null,
  createdAt: '',
  updatedAt: '',
  ...overrides,
});

const target = (
  id: string,
  connectionId: string,
  overrides: Partial<IntegrationTarget> = {}
): IntegrationTarget =>
  ({
    id,
    connectionId,
    provider: 'github',
    name: id,
    containerId: id,
    containerName: id,
    config: {},
    enabled: true,
    createdAt: '',
    updatedAt: '',
    ...overrides,
  }) as IntegrationTarget;

const rule = (targetIds: string[], enabled = true): NotificationRule =>
  ({
    id: targetIds.join(','),
    enabled,
    order: 0,
    conditions: {},
    integrationTargetIds: targetIds,
  }) as unknown as NotificationRule;

const capabilities = (
  overrides: Partial<IntegrationCapabilities> = {}
): IntegrationCapabilities => ({
  maxConnections: 2,
  selfHosted: false,
  used: 0,
  availableProviders: ['github', 'gitlab'],
  gitlabRedirectUri: '',
  ...overrides,
});

describe('buildIntegrationSteps', () => {
  it('starts with connecting a tracker', () => {
    const steps = buildIntegrationSteps({ connections: [], targets: [], rules: [] });
    expect(steps.map((step) => step.state)).toEqual(['todo', 'todo', 'todo']);
    expect(nextIntegrationStep(steps)?.cta?.action).toEqual({ kind: 'connect' });
  });

  it('points an unfinished setup at its connection', () => {
    const steps = buildIntegrationSteps({
      connections: [connection('c1', { status: 'pending_setup' })],
      targets: [],
      rules: [],
    });
    expect(steps[0]).toMatchObject({ state: 'warning', status: 'Setup not finished' });
    expect(nextIntegrationStep(steps)?.cta?.action).toEqual({
      kind: 'open_connection',
      connectionId: 'c1',
    });
  });

  it('asks for a target, then for a rule', () => {
    const connections = [connection('c1')];
    const noTarget = buildIntegrationSteps({ connections, targets: [], rules: [] });
    expect(nextIntegrationStep(noTarget)?.cta?.action).toEqual({
      kind: 'add_target',
      connectionId: 'c1',
    });

    const targets = [target('t1', 'c1')];
    const noRule = buildIntegrationSteps({ connections, targets, rules: [rule(['t1'], false)] });
    expect(noRule[2]).toMatchObject({ state: 'warning', status: 'Issues are only filed by hand' });
    expect(nextIntegrationStep(noRule)?.cta?.action).toEqual({ kind: 'routing_rules' });
  });

  it('is complete once a target is routed, and counts manual-only ones', () => {
    const steps = buildIntegrationSteps({
      connections: [connection('c1')],
      targets: [target('t1', 'c1'), target('t2', 'c1')],
      rules: [rule(['t1'])],
    });
    expect(steps.every((step) => step.state === 'done')).toBe(true);
    expect(steps[2]!.status).toBe('1 target routed · 1 by hand only');
    expect(nextIntegrationStep(steps)).toBeNull();
  });

  it('ignores targets of a connection that cannot file', () => {
    const steps = buildIntegrationSteps({
      connections: [connection('c1', { status: 'needs_reauth' })],
      targets: [target('t1', 'c1')],
      rules: [rule(['t1'])],
    });
    expect(steps.map((step) => step.state)).toEqual(['warning', 'todo', 'todo']);
  });
});

describe('buildProviderCards', () => {
  it('locks every available tracker without access and hides unavailable ones as coming soon', () => {
    const cards = buildProviderCards({
      connections: [],
      targets: [],
      capabilities: capabilities({ maxConnections: 0 }),
    });
    expect(cards.map((card) => card.state)).toEqual([
      'locked',
      'locked',
      'coming_soon',
      'coming_soon',
    ]);
  });

  it('explains a disabled Connect when the plan is full', () => {
    const [github] = buildProviderCards({
      connections: [],
      targets: [],
      capabilities: capabilities({ maxConnections: 1, used: 1 }),
    });
    expect(github!.state).toBe('limit');
    expect(github!.action).toMatchObject({ kind: 'connect' });
    expect(github!.action.kind === 'connect' && github!.action.disabledReason).toMatch(
      /1 connection/
    );
  });

  it('surfaces the broken connection first', () => {
    const [github] = buildProviderCards({
      connections: [
        connection('ok'),
        connection('broken', { status: 'needs_reauth', lastError: 'Token revoked' }),
      ],
      targets: [],
      capabilities: capabilities({ used: 2 }),
    });
    expect(github).toMatchObject({
      state: 'attention',
      summary: 'Token revoked',
      action: { kind: 'open_connection', connectionId: 'broken', tone: 'fix' },
      canConnectAnother: false,
    });
  });

  it('takes the latest delivery over the tracker’s connections', () => {
    const [github, gitlab] = buildProviderCards({
      connections: [
        connection('c1', { lastDeliveredAt: '2026-12-01T10:00:00.000Z' }),
        connection('c2', { lastDeliveredAt: '2026-12-02T10:00:00.000Z' }),
        connection('c3'),
      ],
      targets: [],
      capabilities: capabilities({ maxConnections: 5, used: 3 }),
    });
    expect(github!.lastDeliveredAt).toBe('2026-12-02T10:00:00.000Z');
    expect(gitlab!.lastDeliveredAt).toBeNull();
  });

  it('summarises healthy connections with their targets', () => {
    const [github] = buildProviderCards({
      connections: [connection('c1')],
      targets: [target('t1', 'c1'), target('t2', 'c1')],
      capabilities: capabilities({ used: 1 }),
    });
    expect(github).toMatchObject({
      state: 'connected',
      summary: '1 connection · 2 targets',
      action: { kind: 'open_connection', label: 'Manage' },
      canConnectAnother: true,
    });
  });
});

describe('connectionStatusMeta', () => {
  it('reads an active connection with an error as degraded', () => {
    expect(connectionStatusMeta(connection('c1')).label).toBe('Connected');
    expect(connectionStatusMeta(connection('c1', { lastError: 'x' })).label).toBe(
      'Last call failed'
    );
  });
});

describe('describeTargetRow', () => {
  const routedRule = {
    ...rule(['t1']),
    name: 'Prod',
    conditions: { severities: ['sev1'] },
  } as NotificationRule;

  it('reads a routed target from its first rule', () => {
    const view = describeTargetRow(
      target('t1', 'c1', { config: { labels: ['incident'] } as never }),
      [routedRule, { ...routedRule, name: 'Other' }]
    );
    expect(view).toMatchObject({
      isRouted: true,
      status: { label: 'Routed' },
      routing: 'SEV-1 incidents · +1 rule',
      ruleNames: ['Prod', 'Other'],
      labels: ['incident'],
      needsManualWebhook: false,
    });
  });

  it('flags manual-only, disabled and webhook-less GitLab targets', () => {
    expect(describeTargetRow(target('t1', 'c1'), []).status.label).toBe('By hand only');
    expect(describeTargetRow(target('t1', 'c1', { enabled: false }), [routedRule])).toMatchObject({
      isRouted: false,
      status: { label: 'Disabled' },
    });
    expect(
      describeTargetRow(target('t1', 'c1', { provider: 'gitlab' }), []).needsManualWebhook
    ).toBe(true);
  });
});

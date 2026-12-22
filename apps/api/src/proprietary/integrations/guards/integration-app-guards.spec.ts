// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { BadRequestException, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { IntegrationConnectionStatus, IntegrationProvider } from '@statter/database';
import { IntegrationConnectionPendingGuard } from './integration-connection-pending.guard';
import { IntegrationConnectionSetUpGuard } from './integration-connection-set-up.guard';
import { IntegrationPendingLimitGuard } from './integration-pending-limit.guard';
import { IntegrationWebhookSecretRotatableGuard } from './integration-webhook-secret-rotatable.guard';
import { IntegrationConnectionService } from '../services/integration-connection.service';
import { getConnectionIdsAllowedByPlan } from '../lib/plan-allowance';
import { INTEGRATION_CAPABILITIES } from '../../../billing/constants/integration-capabilities.constant';
import { WorkspacePlan } from '@statter/database';

const contextFor = (request: Record<string, unknown>): ExecutionContext =>
  ({ switchToHttp: () => ({ getRequest: () => request }) }) as unknown as ExecutionContext;

const appConnection = {
  settings: { authVariant: 'github_app' },
  status: IntegrationConnectionStatus.ACTIVE,
};

describe('webhook secret rotation', () => {
  const rotatable = new IntegrationWebhookSecretRotatableGuard();
  const rotate = (settings: object | null) =>
    rotatable.canActivate(contextFor({ user: {}, integrationConnection: { settings } }));

  it('is refused for a GitHub App, which owns its secret', () => {
    expect(() => rotate({ authVariant: 'github_app' })).toThrow(BadRequestException);
  });

  it('is allowed for an OAuth application — GitLab does not own the hook secret', () => {
    expect(rotate({ authVariant: 'oauth_app' })).toBe(true);
  });

  it('is refused for a connection without a known variant', () => {
    expect(() => rotate({})).toThrow(BadRequestException);
    expect(() => rotate(null)).toThrow(BadRequestException);
  });
});

describe('callback connection states per purpose', () => {
  const guard = new IntegrationConnectionPendingGuard();
  const connection = (status: IntegrationConnectionStatus, authVariant: string) => ({
    status,
    settings: { authVariant },
  });
  const check = (purpose: string, c: object) =>
    guard.canActivate(
      contextFor({ user: {}, integrationConnection: c, integrationState: { purpose, data: '' } })
    );

  it('oauth needs an unfinished OAuth application', () => {
    expect(check('oauth', connection(IntegrationConnectionStatus.PENDING_SETUP, 'oauth_app'))).toBe(
      true
    );
    expect(() =>
      check('oauth', connection(IntegrationConnectionStatus.PENDING_SETUP, 'github_app'))
    ).toThrow();
    expect(() =>
      check('oauth', connection(IntegrationConnectionStatus.ACTIVE, 'oauth_app'))
    ).toThrow();
  });

  it('reauth needs an active or parked OAuth application, never an unfinished one', () => {
    expect(check('reauth', connection(IntegrationConnectionStatus.NEEDS_REAUTH, 'oauth_app'))).toBe(
      true
    );
    expect(check('reauth', connection(IntegrationConnectionStatus.ACTIVE, 'oauth_app'))).toBe(true);
    expect(() =>
      check('reauth', connection(IntegrationConnectionStatus.PENDING_SETUP, 'oauth_app'))
    ).toThrow();
    expect(() =>
      check('reauth', connection(IntegrationConnectionStatus.ACTIVE, 'token'))
    ).toThrow();
  });

  it('install also accepts a GitHub App that needs a reconnect, but never an active one', () => {
    expect(
      check('install', connection(IntegrationConnectionStatus.NEEDS_REAUTH, 'github_app'))
    ).toBe(true);
    expect(() =>
      check('install', connection(IntegrationConnectionStatus.ACTIVE, 'github_app'))
    ).toThrow();
    expect(() =>
      check('manifest', connection(IntegrationConnectionStatus.NEEDS_REAUTH, 'github_app'))
    ).toThrow();
  });

  it('the GitHub steps still need an unfinished GitHub App', () => {
    expect(
      check('install', connection(IntegrationConnectionStatus.PENDING_SETUP, 'github_app'))
    ).toBe(true);
    expect(() =>
      check('install', connection(IntegrationConnectionStatus.PENDING_SETUP, 'oauth_app'))
    ).toThrow();
  });
});

describe('pending setups', () => {
  it('limits unfinished setups per workspace', async () => {
    const guard = (count: number) =>
      new IntegrationPendingLimitGuard({
        countPendingByWorkspaceId: jest.fn().mockResolvedValue(count),
      } as unknown as IntegrationConnectionService);
    const request = { user: {}, workspace: { id: 'ws-1' } };

    await expect(guard(2).canActivate(contextFor(request))).resolves.toBe(true);
    await expect(guard(3).canActivate(contextFor(request))).rejects.toThrow(ForbiddenException);
  });

  it('lets the callbacks through only for an unfinished app connection', () => {
    const guard = new IntegrationConnectionPendingGuard();
    const pending = {
      settings: { authVariant: 'github_app' },
      status: IntegrationConnectionStatus.PENDING_SETUP,
    };

    expect(guard.canActivate(contextFor({ user: {}, integrationConnection: pending }))).toBe(true);
    expect(() =>
      guard.canActivate(contextFor({ user: {}, integrationConnection: appConnection }))
    ).toThrow();
    expect(() =>
      guard.canActivate(
        contextFor({
          user: {},
          integrationConnection: {
            settings: {},
            status: IntegrationConnectionStatus.PENDING_SETUP,
          },
        })
      )
    ).toThrow();
  });

  it('keeps targets away from unfinished connections', () => {
    const guard = new IntegrationConnectionSetUpGuard();

    expect(() =>
      guard.canActivate(
        contextFor({
          user: {},
          integrationConnection: { status: IntegrationConnectionStatus.PENDING_SETUP },
        })
      )
    ).toThrow();
    expect(guard.canActivate(contextFor({ user: {}, integrationConnection: appConnection }))).toBe(
      true
    );
  });

  it('does not count them against the plan', () => {
    const connections = [
      {
        id: 'a',
        provider: IntegrationProvider.GITHUB,
        baseUrl: null,
        status: IntegrationConnectionStatus.PENDING_SETUP,
      },
      {
        id: 'b',
        provider: IntegrationProvider.GITHUB,
        baseUrl: null,
        status: IntegrationConnectionStatus.ACTIVE,
      },
      {
        id: 'c',
        provider: IntegrationProvider.GITHUB,
        baseUrl: null,
        status: IntegrationConnectionStatus.ACTIVE,
      },
    ];

    expect([
      ...getConnectionIdsAllowedByPlan(
        connections,
        INTEGRATION_CAPABILITIES[WorkspacePlan.PREMIUM]
      ),
    ]).toEqual(['b', 'c']);
  });
});

// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { BadRequestException, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { IntegrationProvider, WorkspacePlan } from '@statter/database';
import { IntegrationBaseUrlGuard } from './integration-base-url.guard';
import { IntegrationLimitGuard } from './integration-limit.guard';
import { IntegrationProviderPlanGuard } from './integration-provider-plan.guard';
import { IntegrationConnectionService } from '../services/integration-connection.service';

const contextFor = (request: Record<string, unknown>): ExecutionContext =>
  ({
    switchToHttp: () => ({ getRequest: () => request }),
  }) as unknown as ExecutionContext;

const workspaceOn = (plan: WorkspacePlan) => ({
  id: 'ws-1',
  subscription: { plan, status: 'active' },
});

const requestFor = (plan: WorkspacePlan, body: Record<string, unknown> = {}) => ({
  user: {},
  workspace: workspaceOn(plan),
  params: { provider: IntegrationProvider.GITHUB },
  body,
});

describe('IntegrationProviderPlanGuard', () => {
  const guard = new IntegrationProviderPlanGuard();

  it('leaves unauthenticated or workspace-less requests to the guards before it', () => {
    expect(guard.canActivate(contextFor({}))).toBe(true);
    expect(guard.canActivate(contextFor({ user: {}, params: {} }))).toBe(true);
  });

  it('rejects the Free plan', () => {
    expect(() => guard.canActivate(contextFor(requestFor(WorkspacePlan.FREE)))).toThrow(
      ForbiddenException
    );
  });

  it('lets Premium connect the cloud but not a self-managed instance', () => {
    expect(guard.canActivate(contextFor(requestFor(WorkspacePlan.PREMIUM)))).toBe(true);
    expect(
      guard.canActivate(
        contextFor(requestFor(WorkspacePlan.PREMIUM, { baseUrl: 'https://github.com' }))
      )
    ).toBe(true);
    expect(() =>
      guard.canActivate(
        contextFor(requestFor(WorkspacePlan.PREMIUM, { baseUrl: 'https://github.acme.corp' }))
      )
    ).toThrow(/Business/);
  });

  it('lets Business connect a self-managed instance', () => {
    expect(
      guard.canActivate(
        contextFor(requestFor(WorkspacePlan.BUSINESS, { baseUrl: 'https://github.acme.corp' }))
      )
    ).toBe(true);
  });
});

describe('IntegrationProviderPlanGuard for GitLab', () => {
  const guard = new IntegrationProviderPlanGuard();
  const gitlab = (plan: WorkspacePlan, body: Record<string, unknown> = {}) => ({
    ...requestFor(plan, body),
    params: { provider: IntegrationProvider.GITLAB },
  });

  it('lets Premium use gitlab.com but not a self-managed instance', () => {
    expect(guard.canActivate(contextFor(gitlab(WorkspacePlan.PREMIUM)))).toBe(true);
    expect(
      guard.canActivate(
        contextFor(gitlab(WorkspacePlan.PREMIUM, { baseUrl: 'https://gitlab.com' }))
      )
    ).toBe(true);
    expect(() =>
      guard.canActivate(
        contextFor(gitlab(WorkspacePlan.PREMIUM, { baseUrl: 'https://gitlab.acme.corp' }))
      )
    ).toThrow(/Business/);
  });

  it('lets Business use a self-managed instance and keeps Free out', () => {
    expect(
      guard.canActivate(
        contextFor(gitlab(WorkspacePlan.BUSINESS, { baseUrl: 'https://gitlab.acme.corp' }))
      )
    ).toBe(true);
    expect(() => guard.canActivate(contextFor(gitlab(WorkspacePlan.FREE)))).toThrow(
      ForbiddenException
    );
  });
});

describe('IntegrationBaseUrlGuard for GitLab', () => {
  const guard = new IntegrationBaseUrlGuard();
  const gitlab = (baseUrl: string) => ({
    ...requestFor(WorkspacePlan.BUSINESS, { baseUrl }),
    params: { provider: IntegrationProvider.GITLAB },
  });

  it.each([
    'https://gitlab.example.com:22',
    'https://gitlab.example.com:6379',
    'https://10.0.0.5',
    'https://169.254.169.254',
    'http://gitlab.example.com',
  ])('refuses %s', async (baseUrl) => {
    await expect(guard.canActivate(contextFor(gitlab(baseUrl)))).rejects.toThrow(
      BadRequestException
    );
  });

  it('accepts the allowed https ports', async () => {
    await expect(guard.canActivate(contextFor(gitlab('https://gitlab.com:443')))).resolves.toBe(
      true
    );
  });
});

describe('IntegrationLimitGuard', () => {
  const guardWith = (count: number) =>
    new IntegrationLimitGuard({
      countByWorkspaceId: jest.fn().mockResolvedValue(count),
    } as unknown as IntegrationConnectionService);

  it('allows connections up to the plan limit', async () => {
    await expect(
      guardWith(1).canActivate(contextFor(requestFor(WorkspacePlan.PREMIUM)))
    ).resolves.toBe(true);
  });

  it('rejects the connection past the limit', async () => {
    await expect(
      guardWith(2).canActivate(contextFor(requestFor(WorkspacePlan.PREMIUM)))
    ).rejects.toThrow(/up to 2/);
    await expect(
      guardWith(10).canActivate(contextFor(requestFor(WorkspacePlan.BUSINESS)))
    ).rejects.toThrow(ForbiddenException);
  });

  it('leaves a plan without the feature to the plan guard', async () => {
    await expect(
      guardWith(0).canActivate(contextFor(requestFor(WorkspacePlan.FREE)))
    ).resolves.toBe(true);
  });
});

describe('IntegrationBaseUrlGuard', () => {
  const guard = new IntegrationBaseUrlGuard();

  it.each([
    'http://gitlab.example.com',
    'https://127.0.0.1',
    'https://169.254.169.254',
    'https://2130706433',
    'https://[::1]',
    'https://localhost',
  ])('refuses %s', async (baseUrl) => {
    await expect(
      guard.canActivate(contextFor(requestFor(WorkspacePlan.BUSINESS, { baseUrl })))
    ).rejects.toThrow(BadRequestException);
  });

  it('accepts no baseUrl for GitHub cloud', async () => {
    await expect(guard.canActivate(contextFor(requestFor(WorkspacePlan.PREMIUM)))).resolves.toBe(
      true
    );
  });
});

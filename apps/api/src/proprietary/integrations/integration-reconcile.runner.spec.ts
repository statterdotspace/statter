// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'crypto';
import {
  IncidentEventType,
  IncidentExternalIssueOrm,
  IntegrationConnectionStatus,
  IntegrationProvider,
} from '@statter/database';
import { providerError } from '../../core/lib/safe-http';
import { IncidentEventService } from '../../incident/incident-event.service';
import { IntegrationReconcileRunner } from './integration-reconcile.runner';
import { IssueTrackerRegistry } from './issue-tracker.registry';
import { sealCredentials } from './lib/integration-secrets';
import { parseKeyring } from '@statter/utils';
import { IncidentExternalIssueService } from './services/incident-external-issue.service';
import { IntegrationConnectionService } from './services/integration-connection.service';

const keys = `k1:${randomBytes(32).toString('base64')}`;

const link = (id: string, overrides: Partial<IncidentExternalIssueOrm> = {}) =>
  ({
    id,
    incidentId: 'inc-1',
    connectionId: 'conn-1',
    workspaceId: 'ws-1',
    externalKey: `acme/api#${id}`,
    externalUrl: `https://github.com/acme/api/issues/${id}`,
    externalState: 'open',
    ...overrides,
  }) as IncidentExternalIssueOrm;

const setup = (status = IntegrationConnectionStatus.ACTIVE) => {
  const provider = {
    displayName: 'GitHub',
    getIssueState: jest.fn().mockResolvedValue({ state: 'open', assignee: null }),
  };
  const externalIssueService = {
    findDueForReconcile: jest.fn(),
    updateById: jest.fn().mockResolvedValue(undefined),
  };
  const connectionService = {
    findWithSecretsByIdAndWorkspaceId: jest.fn().mockResolvedValue({
      id: 'conn-1',
      workspaceId: 'ws-1',
      provider: IntegrationProvider.GITHUB,
      status,
      baseUrl: null,
      settings: {},
      credentials: sealCredentials({ appId: '42' }, parseKeyring(keys)),
    }),
    markNeedsReauth: jest.fn().mockResolvedValue(undefined),
  };
  const incidentEventService = { record: jest.fn().mockResolvedValue(undefined) };
  const runner = new IntegrationReconcileRunner(
    externalIssueService as unknown as IncidentExternalIssueService,
    connectionService as unknown as IntegrationConnectionService,
    incidentEventService as unknown as IncidentEventService,
    { get: jest.fn().mockReturnValue(provider) } as unknown as IssueTrackerRegistry,
    { get: jest.fn().mockReturnValue(keys) } as unknown as ConfigService
  );
  return { runner, provider, externalIssueService, connectionService, incidentEventService };
};

describe('IntegrationReconcileRunner', () => {
  it('stores the tracker state and records a timeline event only when it changed', async () => {
    const { runner, provider, externalIssueService, incidentEventService } = setup();
    externalIssueService.findDueForReconcile.mockResolvedValue([link('1'), link('2')]);
    provider.getIssueState
      .mockResolvedValueOnce({ state: 'closed', assignee: 'grace' })
      .mockResolvedValueOnce({ state: 'open', assignee: null });

    await runner.handleTick();

    expect(externalIssueService.updateById).toHaveBeenCalledWith(
      '1',
      expect.objectContaining({ externalState: 'closed', externalAssignee: 'grace' })
    );
    expect(incidentEventService.record).toHaveBeenCalledTimes(1);
    expect(incidentEventService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        type: IncidentEventType.EXTERNAL_ISSUE_UPDATED,
        message: 'GitHub issue acme/api#1 closed',
      })
    );
  });

  it('touches a link whose check failed so it cannot monopolise the next batches', async () => {
    const { runner, provider, externalIssueService } = setup();
    externalIssueService.findDueForReconcile.mockResolvedValue([link('1'), link('2')]);
    provider.getIssueState
      .mockRejectedValueOnce(providerError('responded 404', 404))
      .mockResolvedValueOnce({ state: 'open', assignee: null });

    await runner.handleTick();

    expect(externalIssueService.updateById).toHaveBeenCalledWith('1', {
      lastSyncedAt: expect.any(Date),
    });
    expect(externalIssueService.updateById).toHaveBeenCalledWith(
      '2',
      expect.objectContaining({ externalState: 'open' })
    );
  });

  it('parks the connection on 401 and stops asking the tracker', async () => {
    const { runner, provider, externalIssueService, connectionService } = setup();
    externalIssueService.findDueForReconcile.mockResolvedValue([link('1'), link('2')]);
    provider.getIssueState.mockRejectedValue(providerError('responded 401', 401));

    await runner.handleTick();

    expect(connectionService.markNeedsReauth).toHaveBeenCalledWith('conn-1', expect.any(String));
    expect(provider.getIssueState).toHaveBeenCalledTimes(1);
    expect(externalIssueService.updateById).not.toHaveBeenCalled();
  });

  it('skips connections that are not active', async () => {
    const { runner, provider, externalIssueService } = setup(
      IntegrationConnectionStatus.NEEDS_REAUTH
    );
    externalIssueService.findDueForReconcile.mockResolvedValue([link('1')]);

    await runner.handleTick();

    expect(provider.getIssueState).not.toHaveBeenCalled();
  });

  it('does not overlap with a tick that is still running', async () => {
    const { runner, externalIssueService } = setup();
    let release!: (links: IncidentExternalIssueOrm[]) => void;
    externalIssueService.findDueForReconcile.mockReturnValue(
      new Promise<IncidentExternalIssueOrm[]>((resolve) => (release = resolve))
    );

    const first = runner.handleTick();
    await runner.handleTick();
    release([]);
    await first;

    expect(externalIssueService.findDueForReconcile).toHaveBeenCalledTimes(1);
  });
});

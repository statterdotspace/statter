// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { IntegrationConnectionStatus, IntegrationProvider, WorkspacePlan } from '@statter/database';
import { IntegrationConnectionService } from '../services/integration-connection.service';
import { IntegrationPlanChangedListener } from './integration-plan-changed.listener';

const connection = (id: string, status: IntegrationConnectionStatus, settings = {}) => ({
  id,
  status,
  provider: IntegrationProvider.GITHUB,
  baseUrl: null,
  settings,
});

describe('IntegrationPlanChangedListener', () => {
  const run = async (plan: WorkspacePlan, connections: ReturnType<typeof connection>[]) => {
    const service = {
      findAllByWorkspaceId: jest.fn().mockResolvedValue(connections),
      updateById: jest.fn().mockResolvedValue(undefined),
    };
    await new IntegrationPlanChangedListener(
      service as unknown as IntegrationConnectionService
    ).handlePlanChanged({ workspaceId: 'ws-1', plan });
    return service.updateById;
  };

  it('suspends what the plan no longer covers and remembers the previous status', async () => {
    const update = await run(WorkspacePlan.FREE, [
      connection('a', IntegrationConnectionStatus.ACTIVE),
      connection('b', IntegrationConnectionStatus.NEEDS_REAUTH),
    ]);

    expect(update).toHaveBeenCalledWith(
      'a',
      expect.objectContaining({
        status: IntegrationConnectionStatus.SUSPENDED,
        settings: expect.objectContaining({ suspendedFrom: 'active' }),
      })
    );
    expect(update).toHaveBeenCalledWith(
      'b',
      expect.objectContaining({
        settings: expect.objectContaining({ suspendedFrom: 'needs_reauth' }),
      })
    );
  });

  it('keeps the cloud wording of the suspension message', async () => {
    const update = await run(WorkspacePlan.FREE, [
      connection('a', IntegrationConnectionStatus.ACTIVE),
    ]);
    expect(update).toHaveBeenCalledWith(
      'a',
      expect.objectContaining({ lastError: 'Suspended: not included in the current plan' })
    );
  });

  it('applyCapabilities uses the given capabilities and message', async () => {
    const service = {
      findAllByWorkspaceId: jest
        .fn()
        .mockResolvedValue([connection('a', IntegrationConnectionStatus.ACTIVE)]),
      updateById: jest.fn().mockResolvedValue(undefined),
    };
    await new IntegrationPlanChangedListener(
      service as unknown as IntegrationConnectionService
    ).applyCapabilities('ws-1', { maxConnections: 0, selfHosted: false }, 'custom');
    expect(service.updateById).toHaveBeenCalledWith(
      'a',
      expect.objectContaining({ status: IntegrationConnectionStatus.SUSPENDED, lastError: 'custom' })
    );
  });

  it('does not revive broken credentials on upgrade', async () => {
    const update = await run(WorkspacePlan.BUSINESS, [
      connection('a', IntegrationConnectionStatus.SUSPENDED, { suspendedFrom: 'active' }),
      connection('b', IntegrationConnectionStatus.SUSPENDED, { suspendedFrom: 'needs_reauth' }),
    ]);

    expect(update).toHaveBeenCalledWith('a', {
      status: IntegrationConnectionStatus.ACTIVE,
      settings: {},
      lastError: null,
      lastErrorAt: null,
    });
    expect(update).toHaveBeenCalledWith('b', {
      status: IntegrationConnectionStatus.NEEDS_REAUTH,
      settings: {},
      lastError: null,
      lastErrorAt: null,
    });
  });
});

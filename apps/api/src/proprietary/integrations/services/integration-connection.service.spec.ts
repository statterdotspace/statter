// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { IntegrationConnectionStatus } from '@statter/database';
import { FindOperator, Repository } from 'typeorm';
import { IntegrationConnectionOrm } from '@statter/database';
import { IntegrationConnectionService } from './integration-connection.service';

describe('IntegrationConnectionService counting', () => {
  const setup = () => {
    const repo = {
      count: jest.fn().mockResolvedValue(0),
      delete: jest.fn().mockResolvedValue({ affected: 2 }),
    };
    return {
      repo,
      service: new IntegrationConnectionService(
        repo as unknown as Repository<IntegrationConnectionOrm>
      ),
    };
  };

  it('leaves unfinished setups out of the connection count', async () => {
    const { service, repo } = setup();

    await service.countByWorkspaceId('ws-1');

    const where = repo.count.mock.calls[0][0].where;
    expect(where.workspaceId).toBe('ws-1');
    expect(where.status).toBeInstanceOf(FindOperator);
    expect(where.status.type).toBe('not');
    expect(where.status.value).toBe(IntegrationConnectionStatus.PENDING_SETUP);
  });

  it('counts the unfinished ones on their own', async () => {
    const { service, repo } = setup();

    await service.countPendingByWorkspaceId('ws-1');

    expect(repo.count).toHaveBeenCalledWith({
      where: { workspaceId: 'ws-1', status: IntegrationConnectionStatus.PENDING_SETUP },
    });
  });

  it('cleans up only unfinished setups', async () => {
    const { service, repo } = setup();

    await expect(service.deletePendingCreatedBefore(new Date())).resolves.toBe(2);
    expect(repo.delete.mock.calls[0][0].status).toBe(IntegrationConnectionStatus.PENDING_SETUP);
  });
});

describe('IntegrationConnectionService writes', () => {
  const pendingParams = {
    workspaceId: 'ws-1',
    name: 'GitHub',
  } as Partial<IntegrationConnectionOrm> & {
    workspaceId: string;
  };

  const setup = (pendingCount: number, affected = 1) => {
    const inner = {
      count: jest.fn().mockResolvedValue(pendingCount),
      create: jest.fn((params) => params),
      save: jest.fn((params) => Promise.resolve({ id: 'conn-1', ...params })),
    };
    const manager = {
      query: jest.fn().mockResolvedValue(undefined),
      getRepository: jest.fn().mockReturnValue(inner),
    };
    const repo = {
      manager: { transaction: jest.fn((work) => work(manager)) },
      update: jest.fn().mockResolvedValue({ affected }),
      findOneOrFail: jest.fn().mockResolvedValue({ id: 'conn-1' }),
    };
    return {
      inner,
      manager,
      repo,
      service: new IntegrationConnectionService(
        repo as unknown as Repository<IntegrationConnectionOrm>
      ),
    };
  };

  it('serialises pending setups of a workspace behind an advisory lock', async () => {
    const { service, manager, inner } = setup(1);

    await expect(service.createPending(pendingParams, 3)).resolves.toMatchObject({ id: 'conn-1' });

    expect(manager.query).toHaveBeenCalledWith(expect.stringContaining('pg_advisory_xact_lock'), [
      'integration-connections:ws-1',
    ]);
    expect(manager.query.mock.invocationCallOrder[0]).toBeLessThan(
      inner.count.mock.invocationCallOrder[0]
    );
    expect(inner.count.mock.calls[0][0].where.status).toBe(
      IntegrationConnectionStatus.PENDING_SETUP
    );
  });

  it('creates nothing once the workspace is at its pending limit', async () => {
    const { service, inner } = setup(3);

    await expect(service.createPending(pendingParams, 3)).resolves.toBeNull();
    expect(inner.save).not.toHaveBeenCalled();
  });

  it('updates only a connection that is still in an allowed status', async () => {
    const { service, repo } = setup(0);

    await expect(
      service.updateIfStatusIn('conn-1', [IntegrationConnectionStatus.NEEDS_REAUTH], {
        status: IntegrationConnectionStatus.ACTIVE,
      })
    ).resolves.toEqual({ id: 'conn-1' });

    const where = repo.update.mock.calls[0][0];
    expect(where.id).toBe('conn-1');
    expect(where.status).toBeInstanceOf(FindOperator);
    expect(where.status.value).toEqual([IntegrationConnectionStatus.NEEDS_REAUTH]);
  });

  it('answers null when a concurrent change moved the status away', async () => {
    const { service, repo } = setup(0, 0);

    await expect(
      service.updateIfStatusIn('conn-1', [IntegrationConnectionStatus.NEEDS_REAUTH], {})
    ).resolves.toBeNull();
    expect(repo.findOneOrFail).not.toHaveBeenCalled();
  });

  it('restores from needs_reauth with a conditional update', async () => {
    const { service, repo } = setup(0);

    await service.restoreFromNeedsReauth('conn-1');

    expect(repo.update).toHaveBeenCalledWith(
      { id: 'conn-1', status: IntegrationConnectionStatus.NEEDS_REAUTH },
      { status: IntegrationConnectionStatus.ACTIVE, lastError: null, lastErrorAt: null }
    );
  });
});

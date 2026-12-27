// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { IntegrationDeliveryOrm, IntegrationDeliveryStatus } from '@statter/database';
import { FindOperator, Repository } from 'typeorm';
import { IntegrationDeliveryService } from './integration-delivery.service';

const setup = () => {
  const query = {
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    getRawMany: jest.fn().mockResolvedValue([]),
  };
  const repo = {
    findAndCount: jest.fn().mockResolvedValue([[], 0]),
    update: jest.fn().mockResolvedValue({ affected: 1 }),
    createQueryBuilder: jest.fn(() => query),
  };
  return {
    repo,
    query,
    service: new IntegrationDeliveryService(repo as unknown as Repository<IntegrationDeliveryOrm>),
  };
};

describe('IntegrationDeliveryService.listByWorkspaceId', () => {
  it('lists everything of the workspace without a filter', async () => {
    const { service, repo } = setup();

    await service.listByWorkspaceId('ws-1', 1, 10);

    expect(repo.findAndCount.mock.calls[0][0].where).toEqual({ workspaceId: 'ws-1' });
  });

  it('treats pending as pending and in flight', async () => {
    const { service, repo } = setup();

    await service.listByWorkspaceId('ws-1', 1, 10, 'pending');

    const status = repo.findAndCount.mock.calls[0][0].where.status as FindOperator<unknown>;
    expect(status.value).toEqual([
      IntegrationDeliveryStatus.PENDING,
      IntegrationDeliveryStatus.IN_FLIGHT,
    ]);
  });

  it('maps failed to dead and delivered to succeeded', async () => {
    const { service, repo } = setup();

    await service.listByWorkspaceId('ws-1', 1, 10, 'dead');
    await service.listByWorkspaceId('ws-1', 1, 10, 'succeeded');

    expect(repo.findAndCount.mock.calls[0][0].where.status.value).toEqual(['dead']);
    expect(repo.findAndCount.mock.calls[1][0].where.status.value).toEqual(['succeeded']);
  });
});

describe('IntegrationDeliveryService connection filter', () => {
  it('narrows the list to one connection, always within the workspace', async () => {
    const { service, repo } = setup();

    await service.listByWorkspaceId('ws-1', 1, 10, undefined, 'conn-1');

    expect(repo.findAndCount.mock.calls[0][0].where).toEqual({
      workspaceId: 'ws-1',
      connectionId: 'conn-1',
    });
  });
});

describe('IntegrationDeliveryService.requeueDeadByIdAndWorkspaceId', () => {
  it('only touches a dead delivery of the workspace and resets its attempts', async () => {
    const { service, repo } = setup();

    await expect(service.requeueDeadByIdAndWorkspaceId('d-1', 'ws-1')).resolves.toBe(true);

    const [where, values] = repo.update.mock.calls[0];
    expect(where).toEqual({
      id: 'd-1',
      workspaceId: 'ws-1',
      status: IntegrationDeliveryStatus.DEAD,
    });
    expect(values).toMatchObject({
      status: IntegrationDeliveryStatus.PENDING,
      attempts: 0,
      lockedUntil: null,
      completedAt: null,
    });
    expect(values.nextAttemptAt).toBeInstanceOf(Date);
    expect(values).not.toHaveProperty('lastError');
  });

  it('reports a delivery that is no longer dead', async () => {
    const { service, repo } = setup();
    repo.update.mockResolvedValue({ affected: 0 });

    await expect(service.requeueDeadByIdAndWorkspaceId('d-1', 'ws-1')).resolves.toBe(false);
  });
});

describe('IntegrationDeliveryService.findLastDeliveredAtByWorkspaceId', () => {
  it('skips the query without connections', async () => {
    const { service, repo } = setup();

    await expect(service.findLastDeliveredAtByWorkspaceId('ws-1', [])).resolves.toEqual(new Map());
    expect(repo.createQueryBuilder).not.toHaveBeenCalled();
  });

  it('aggregates succeeded deliveries per connection in one query', async () => {
    const { service, query } = setup();
    query.getRawMany.mockResolvedValue([
      { connectionId: 'conn-1', lastDeliveredAt: '2026-12-01T10:00:00.000Z' },
      { connectionId: 'conn-2', lastDeliveredAt: null },
    ]);

    const result = await service.findLastDeliveredAtByWorkspaceId('ws-1', ['conn-1', 'conn-2']);

    expect(query.where).toHaveBeenCalledWith('delivery.workspaceId = :workspaceId', {
      workspaceId: 'ws-1',
    });
    expect(query.andWhere).toHaveBeenCalledWith('delivery.status = :status', {
      status: IntegrationDeliveryStatus.SUCCEEDED,
    });
    expect(query.groupBy).toHaveBeenCalledWith('delivery.connectionId');
    expect(result.get('conn-1')).toEqual(new Date('2026-12-01T10:00:00.000Z'));
    expect(result.has('conn-2')).toBe(false);
  });
});

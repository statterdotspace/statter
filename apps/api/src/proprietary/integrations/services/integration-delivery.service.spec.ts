// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { IntegrationDeliveryOrm, IntegrationDeliveryStatus } from '@statter/database';
import { FindOperator, Repository } from 'typeorm';
import { IntegrationDeliveryService } from './integration-delivery.service';

const setup = () => {
  const repo = { findAndCount: jest.fn().mockResolvedValue([[], 0]) };
  return {
    repo,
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

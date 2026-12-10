import { IntegrationDeliveryOrm, IntegrationDeliveryStatus } from '@statter/database';
import { Repository } from 'typeorm';
import { IntegrationDeliveryPruneService } from './integration-delivery-prune.service';
import { RETENTION } from './retention.constants';

const setup = (affected: number[]) => {
  const subquery = {
    select: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    getQuery: jest.fn().mockReturnValue('SELECT delivery.id FROM d'),
  };
  const execute = jest.fn();
  affected.forEach((count) => execute.mockResolvedValueOnce({ affected: count }));
  const deletion = {
    delete: jest.fn().mockReturnThis(),
    from: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    setParameters: jest.fn().mockReturnThis(),
    execute,
  };
  const repo = {
    createQueryBuilder: jest.fn((alias?: string) => (alias ? subquery : deletion)),
  };
  const service = new IntegrationDeliveryPruneService(
    repo as unknown as Repository<IntegrationDeliveryOrm>
  );
  return { service, subquery, deletion, execute };
};

describe('IntegrationDeliveryPruneService', () => {
  it('deletes only finished deliveries older than the retention window', async () => {
    const { service, subquery, deletion } = setup([3]);
    const before = Date.now();

    await expect(service.run()).resolves.toBe(3);

    const [, { cutoff }] = subquery.where.mock.calls[0] as [string, { cutoff: Date }];
    const windowMs = RETENTION.integrationDeliveryRetentionDays * 24 * 60 * 60 * 1000;
    expect(cutoff.getTime()).toBeGreaterThanOrEqual(before - windowMs);
    expect(cutoff.getTime()).toBeLessThanOrEqual(Date.now() - windowMs);
    expect(subquery.andWhere).toHaveBeenCalledWith('delivery.status IN (:...finished)', {
      finished: [IntegrationDeliveryStatus.SUCCEEDED, IntegrationDeliveryStatus.DEAD],
    });
    expect(subquery.limit).toHaveBeenCalledWith(RETENTION.pruneBatchSize);
    expect(deletion.where).toHaveBeenCalledWith('id IN (SELECT delivery.id FROM d)');
  });

  it('keeps deleting while batches come back full', async () => {
    const { service, execute } = setup([RETENTION.pruneBatchSize, RETENTION.pruneBatchSize, 7]);

    await expect(service.run()).resolves.toBe(RETENTION.pruneBatchSize * 2 + 7);
    expect(execute).toHaveBeenCalledTimes(3);
  });

  it('reports what it deleted so far and does not throw when a batch fails', async () => {
    const { service, execute } = setup([RETENTION.pruneBatchSize]);
    execute.mockRejectedValueOnce(new Error('db down'));

    await expect(service.run()).resolves.toBe(RETENTION.pruneBatchSize);
  });
});

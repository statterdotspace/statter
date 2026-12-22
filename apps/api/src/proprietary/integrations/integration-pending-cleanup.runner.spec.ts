// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { PENDING_SETUP_TTL_MS } from './constants/integration-callback.constants';
import { IntegrationPendingCleanupRunner } from './integration-pending-cleanup.runner';
import { IntegrationConnectionService } from './services/integration-connection.service';

const setup = (deletePendingCreatedBefore: jest.Mock) => ({
  runner: new IntegrationPendingCleanupRunner({
    deletePendingCreatedBefore,
  } as unknown as IntegrationConnectionService),
  deletePendingCreatedBefore,
});

describe('IntegrationPendingCleanupRunner', () => {
  it('removes setups older than the time to live', async () => {
    const { runner, deletePendingCreatedBefore } = setup(jest.fn().mockResolvedValue(2));
    const before = Date.now();

    await runner.handleTick();

    const cutoff = deletePendingCreatedBefore.mock.calls[0][0] as Date;
    expect(cutoff.getTime()).toBeGreaterThanOrEqual(before - PENDING_SETUP_TTL_MS);
    expect(cutoff.getTime()).toBeLessThanOrEqual(Date.now() - PENDING_SETUP_TTL_MS);
  });

  it('never throws, so the next tick still runs', async () => {
    const { runner } = setup(jest.fn().mockRejectedValue(new Error('db down')));

    await expect(runner.handleTick()).resolves.toBeUndefined();
  });
});

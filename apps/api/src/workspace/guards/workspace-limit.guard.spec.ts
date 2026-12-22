import { ForbiddenException } from '@nestjs/common';
import { setEditionState } from '../../core/lib/edition-state';
import { useDeploymentMode } from '../../core/lib/test-mode';
import { WorkspaceService } from '../workspace.service';
import { WorkspaceLimitGuard } from './workspace-limit.guard';

describe('WorkspaceLimitGuard', () => {
  const mode = useDeploymentMode();
  afterEach(mode.restore);

  const guardWith = (count: number) =>
    new WorkspaceLimitGuard({
      countAll: jest.fn().mockResolvedValue(count),
    } as unknown as WorkspaceService);

  it('does not limit cloud', async () => {
    mode.set('cloud');
    await expect(guardWith(1_000_000).canActivate()).resolves.toBe(true);
  });

  describe('self-hosted', () => {
    beforeEach(() => mode.set('self-hosted'));

    it('allows community below the cap', async () => {
      await expect(guardWith(2).canActivate()).resolves.toBe(true);
    });

    it('rejects community at the cap', async () => {
      await expect(guardWith(3).canActivate()).rejects.toThrow(ForbiddenException);
    });

    it('lets an active license lift the cap', async () => {
      setEditionState({
        edition: 'enterprise',
        state: 'active',
        features: [],
        expiresAt: null,
        graceEndsAt: null,
      });
      await expect(guardWith(50).canActivate()).resolves.toBe(true);
    });
  });
});

// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { BadRequestException, ExecutionContext } from '@nestjs/common';
import { IntegrationTargetService } from '../../../notifications/services/integration-target.service';
import { BodyIntegrationTargetExistsGuard } from './body-integration-target-exists.guard';

const contextFor = (request: Record<string, unknown>): ExecutionContext =>
  ({
    switchToHttp: () => ({ getRequest: () => request }),
  }) as unknown as ExecutionContext;

describe('issue target input guards', () => {
  const service = {
    findByIdAndWorkspaceId: jest.fn().mockResolvedValue(null),
  } as unknown as IntegrationTargetService;

  it('rejects a non-UUID manual target with 400', async () => {
    const guard = new BodyIntegrationTargetExistsGuard(service);

    await expect(
      guard.canActivate(
        contextFor({ user: {}, workspace: { id: 'ws-1' }, body: { targetId: 'x' } })
      )
    ).rejects.toThrow(BadRequestException);
    expect(service.findByIdAndWorkspaceId).not.toHaveBeenCalled();
  });
});

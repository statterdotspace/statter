import { BadRequestException, ExecutionContext } from '@nestjs/common';
import { IntegrationTargetService } from '../services/integration-target.service';
import { RuleIntegrationTargetsExistGuard } from './rule-integration-targets-exist.guard';

const contextFor = (request: Record<string, unknown>): ExecutionContext =>
  ({
    switchToHttp: () => ({ getRequest: () => request }),
  }) as unknown as ExecutionContext;

const UUID = '3f0c8a52-1d4e-4c7a-9b1e-2a6f5d8c9e01';

describe('RuleIntegrationTargetsExistGuard', () => {
  const service = {
    findByIdsAndWorkspaceId: jest.fn().mockResolvedValue([]),
  } as unknown as IntegrationTargetService;

  it('rejects non-UUID and oversized target lists on rules with 400, before the database', async () => {
    const guard = new RuleIntegrationTargetsExistGuard(service);
    const request = (integrationTargetIds: unknown) =>
      contextFor({ user: {}, workspace: { id: 'ws-1' }, body: { integrationTargetIds } });

    await expect(guard.canActivate(request(['not-a-uuid']))).rejects.toThrow(BadRequestException);
    await expect(guard.canActivate(request(Array(21).fill(UUID)))).rejects.toThrow(/at most 20/);
    expect(service.findByIdsAndWorkspaceId).not.toHaveBeenCalled();
  });
});

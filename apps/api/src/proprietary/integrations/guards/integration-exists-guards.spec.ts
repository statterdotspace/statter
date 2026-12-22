// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { ExecutionContext, NotFoundException } from '@nestjs/common';
import { IntegrationConnectionExistsGuard } from './integration-connection-exists.guard';
import { IntegrationTargetExistsGuard } from './integration-target-exists.guard';
import { IntegrationConnectionService } from '../services/integration-connection.service';
import { IntegrationTargetService } from '../../../notifications/services/integration-target.service';

const contextFor = (request: Record<string, unknown>): ExecutionContext =>
  ({
    switchToHttp: () => ({ getRequest: () => request }),
  }) as unknown as ExecutionContext;

const CONNECTION = { id: '2f1c8f0e-6a3b-4f5e-9d11-0a1b2c3d4e5f', workspaceId: 'ws-a' };
const TARGET = {
  id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  connectionId: '2f1c8f0e-6a3b-4f5e-9d11-0a1b2c3d4e5f',
  workspaceId: 'ws-a',
};

describe('IntegrationConnectionExistsGuard', () => {
  const service = {
    findByIdAndWorkspaceId: jest.fn((id: string, workspaceId: string) =>
      Promise.resolve(
        id === CONNECTION.id && workspaceId === CONNECTION.workspaceId ? CONNECTION : null
      )
    ),
  };
  const guard = new IntegrationConnectionExistsGuard(
    service as unknown as IntegrationConnectionService
  );

  it('attaches a connection of the current workspace', async () => {
    const request: Record<string, unknown> = {
      user: {},
      workspace: { id: 'ws-a' },
      params: { integrationId: '2f1c8f0e-6a3b-4f5e-9d11-0a1b2c3d4e5f' },
    };

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(request['integrationConnection']).toBe(CONNECTION);
  });

  it('answers 404 for a connection of another workspace', async () => {
    const request = {
      user: {},
      workspace: { id: 'ws-b' },
      params: { integrationId: '2f1c8f0e-6a3b-4f5e-9d11-0a1b2c3d4e5f' },
    };

    await expect(guard.canActivate(contextFor(request))).rejects.toThrow(NotFoundException);
    expect(service.findByIdAndWorkspaceId).toHaveBeenLastCalledWith(
      '2f1c8f0e-6a3b-4f5e-9d11-0a1b2c3d4e5f',
      'ws-b'
    );
  });

  it('answers 404 without a query for an id that is not a UUID', async () => {
    service.findByIdAndWorkspaceId.mockClear();
    const request = { user: {}, workspace: { id: 'ws-a' }, params: { integrationId: 'nope' } };

    await expect(guard.canActivate(contextFor(request))).rejects.toThrow(NotFoundException);
    expect(service.findByIdAndWorkspaceId).not.toHaveBeenCalled();
  });

  it('leaves unauthenticated requests to the auth guard', async () => {
    await expect(
      guard.canActivate(
        contextFor({ params: { integrationId: '2f1c8f0e-6a3b-4f5e-9d11-0a1b2c3d4e5f' } })
      )
    ).resolves.toBe(true);
  });
});

describe('IntegrationTargetExistsGuard', () => {
  const service = {
    findByIdAndConnectionIdAndWorkspaceId: jest.fn(
      (id: string, connectionId: string, workspaceId: string) =>
        Promise.resolve(
          id === TARGET.id &&
            connectionId === TARGET.connectionId &&
            workspaceId === TARGET.workspaceId
            ? TARGET
            : null
        )
    ),
  };
  const guard = new IntegrationTargetExistsGuard(service as unknown as IntegrationTargetService);

  it('resolves a target along the whole ownership chain', async () => {
    const request: Record<string, unknown> = {
      user: {},
      integrationConnection: CONNECTION,
      params: { targetId: '7c9e6679-7425-40de-944b-e07fc1f90ae7' },
    };

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(request['integrationTarget']).toBe(TARGET);
  });

  it('answers 404 for a target under another connection', async () => {
    const request = {
      user: {},
      integrationConnection: { id: 'conn-b', workspaceId: 'ws-b' },
      params: { targetId: '7c9e6679-7425-40de-944b-e07fc1f90ae7' },
    };

    await expect(guard.canActivate(contextFor(request))).rejects.toThrow(NotFoundException);
  });

  it('answers 404 without a query for an id that is not a UUID', async () => {
    service.findByIdAndConnectionIdAndWorkspaceId.mockClear();
    const request = { user: {}, integrationConnection: CONNECTION, params: { targetId: 'nope' } };

    await expect(guard.canActivate(contextFor(request))).rejects.toThrow(NotFoundException);
    expect(service.findByIdAndConnectionIdAndWorkspaceId).not.toHaveBeenCalled();
  });

  it('waits for the connection guard', async () => {
    await expect(
      guard.canActivate(
        contextFor({ user: {}, params: { targetId: '7c9e6679-7425-40de-944b-e07fc1f90ae7' } })
      )
    ).resolves.toBe(true);
  });
});

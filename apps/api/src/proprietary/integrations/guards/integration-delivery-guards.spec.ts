// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { ConflictException, ExecutionContext, NotFoundException } from '@nestjs/common';
import { IntegrationDeliveryStatus } from '@statter/database';
import { IntegrationDeliveryService } from '../services/integration-delivery.service';
import { IntegrationDeliveryExistsGuard } from './integration-delivery-exists.guard';
import { IntegrationDeliveryRetryableGuard } from './integration-delivery-retryable.guard';

const contextFor = (request: Record<string, unknown>): ExecutionContext =>
  ({
    switchToHttp: () => ({ getRequest: () => request }),
  }) as unknown as ExecutionContext;

const DELIVERY_ID = '3b241101-e2bb-4255-8caf-4136c566a962';
const DELIVERY = { id: DELIVERY_ID, workspaceId: 'ws-a', status: IntegrationDeliveryStatus.DEAD };

describe('IntegrationDeliveryExistsGuard', () => {
  const service = {
    findByIdAndWorkspaceId: jest.fn((id: string, workspaceId: string) =>
      Promise.resolve(id === DELIVERY.id && workspaceId === DELIVERY.workspaceId ? DELIVERY : null)
    ),
  };
  const guard = new IntegrationDeliveryExistsGuard(
    service as unknown as IntegrationDeliveryService
  );

  it('attaches a delivery of the current workspace', async () => {
    const request: Record<string, unknown> = {
      user: {},
      workspace: { id: 'ws-a' },
      params: { deliveryId: DELIVERY_ID },
    };

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(request['integrationDelivery']).toBe(DELIVERY);
  });

  it('answers 404 for a delivery of another workspace', async () => {
    const request = { user: {}, workspace: { id: 'ws-b' }, params: { deliveryId: DELIVERY_ID } };

    await expect(guard.canActivate(contextFor(request))).rejects.toThrow(NotFoundException);
    expect(service.findByIdAndWorkspaceId).toHaveBeenLastCalledWith(DELIVERY_ID, 'ws-b');
  });

  it('answers 404 without a query for an id that is not a UUID', async () => {
    service.findByIdAndWorkspaceId.mockClear();
    const request = { user: {}, workspace: { id: 'ws-a' }, params: { deliveryId: 'nope' } };

    await expect(guard.canActivate(contextFor(request))).rejects.toThrow(NotFoundException);
    expect(service.findByIdAndWorkspaceId).not.toHaveBeenCalled();
  });

  it('leaves an unauthenticated request to the auth guard', async () => {
    await expect(
      guard.canActivate(contextFor({ params: { deliveryId: DELIVERY_ID } }))
    ).resolves.toBe(true);
  });
});

describe('IntegrationDeliveryRetryableGuard', () => {
  const guard = new IntegrationDeliveryRetryableGuard();

  it('lets a dead delivery through', () => {
    expect(guard.canActivate(contextFor({ user: {}, integrationDelivery: DELIVERY }))).toBe(true);
  });

  it.each([
    IntegrationDeliveryStatus.PENDING,
    IntegrationDeliveryStatus.IN_FLIGHT,
    IntegrationDeliveryStatus.SUCCEEDED,
  ])('answers 409 for a %s delivery', (status) => {
    expect(() =>
      guard.canActivate(contextFor({ user: {}, integrationDelivery: { ...DELIVERY, status } }))
    ).toThrow(ConflictException);
  });

  it('waits for the delivery to be resolved first', () => {
    expect(guard.canActivate(contextFor({ user: {} }))).toBe(true);
  });
});

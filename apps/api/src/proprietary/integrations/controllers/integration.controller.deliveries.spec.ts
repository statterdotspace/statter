// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  IntegrationConnectionOrm,
  IntegrationDeliveryOrm,
  IntegrationDeliveryStatus,
  IntegrationDeliveryVariant,
  UserOrm,
  WorkspaceOrm,
} from '@statter/database';
import type { Request } from 'express';
import { AUDIT_RECORD_EVENT } from '../../../core/audit/audit-record.event';
import { NotificationRuleService } from '../../../notifications/services/notification-rule.service';
import { IntegrationTargetService } from '../../../notifications/services/integration-target.service';
import { IssueTrackerRegistry } from '../issue-tracker.registry';
import { GithubAppService } from '../providers/github/github-app.service';
import { IntegrationConnectionService } from '../services/integration-connection.service';
import { IntegrationDeliveryService } from '../services/integration-delivery.service';
import { IntegrationStateService } from '../services/integration-state.service';
import { IntegrationController } from './integration.controller';

const workspace = { id: 'ws-1' } as WorkspaceOrm;
const user = { id: 'user-1', email: 'owner@example.com' } as UserOrm;
const request = { ip: '127.0.0.1', get: () => undefined } as unknown as Request;
const dead = {
  id: 'delivery-1',
  workspaceId: 'ws-1',
  connectionId: 'conn-1',
  variant: IntegrationDeliveryVariant.CREATE_ISSUE,
  status: IntegrationDeliveryStatus.DEAD,
} as IntegrationDeliveryOrm;

const setup = () => {
  const deliveryService = {
    requeueDeadByIdAndWorkspaceId: jest.fn().mockResolvedValue(true),
    findByIdAndWorkspaceId: jest
      .fn()
      .mockResolvedValue({ ...dead, status: IntegrationDeliveryStatus.PENDING, attempts: 0 }),
    findLastDeliveredAtByWorkspaceId: jest.fn().mockResolvedValue(new Map()),
  };
  const connectionService = { findAllByWorkspaceId: jest.fn().mockResolvedValue([]) };
  const eventEmitter = { emit: jest.fn() };
  const controller = new IntegrationController(
    connectionService as unknown as IntegrationConnectionService,
    {} as IntegrationTargetService,
    deliveryService as unknown as IntegrationDeliveryService,
    {} as NotificationRuleService,
    {} as IssueTrackerRegistry,
    {} as ConfigService,
    eventEmitter as unknown as EventEmitter2,
    {} as IntegrationStateService,
    {} as GithubAppService
  );
  return { controller, deliveryService, connectionService, eventEmitter };
};

describe('IntegrationController.retryDelivery', () => {
  it('requeues the dead delivery within the workspace and audits it', async () => {
    const { controller, deliveryService, eventEmitter } = setup();

    const result = await controller.retryDelivery(dead.id, workspace, user, dead, request);

    expect(deliveryService.requeueDeadByIdAndWorkspaceId).toHaveBeenCalledWith(dead.id, 'ws-1');
    expect(result).toMatchObject({ id: dead.id, status: IntegrationDeliveryStatus.PENDING });
    expect(eventEmitter.emit).toHaveBeenCalledWith(
      AUDIT_RECORD_EVENT,
      expect.objectContaining({
        workspaceId: 'ws-1',
        targetId: 'conn-1',
        metadata: { deliveryId: dead.id, deliveryRetried: true },
      })
    );
  });

  it('answers 409 when the delivery stopped being dead in the meantime', async () => {
    const { controller, deliveryService, eventEmitter } = setup();
    deliveryService.requeueDeadByIdAndWorkspaceId.mockResolvedValue(false);

    await expect(controller.retryDelivery(dead.id, workspace, user, dead, request)).rejects.toThrow(
      ConflictException
    );
    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });
});

describe('IntegrationController.list', () => {
  it('adds lastDeliveredAt from one aggregate over every connection', async () => {
    const { controller, deliveryService, connectionService } = setup();
    const at = new Date('2026-12-01T10:00:00.000Z');
    connectionService.findAllByWorkspaceId.mockResolvedValue([
      { id: 'conn-1', workspaceId: 'ws-1', settings: {} } as IntegrationConnectionOrm,
      { id: 'conn-2', workspaceId: 'ws-1', settings: {} } as IntegrationConnectionOrm,
    ]);
    deliveryService.findLastDeliveredAtByWorkspaceId.mockResolvedValue(new Map([['conn-1', at]]));

    const result = await controller.list(workspace);

    expect(deliveryService.findLastDeliveredAtByWorkspaceId).toHaveBeenCalledTimes(1);
    expect(deliveryService.findLastDeliveredAtByWorkspaceId).toHaveBeenCalledWith('ws-1', [
      'conn-1',
      'conn-2',
    ]);
    expect(result.map((entry) => entry.lastDeliveredAt)).toEqual([at, null]);
  });
});

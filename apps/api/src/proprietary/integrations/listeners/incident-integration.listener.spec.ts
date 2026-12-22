// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { ConfigService } from '@nestjs/config';
import { IncidentEventType, IncidentSeverity, MonitorEnvironment } from '@statter/database';
import { NotificationRuleService } from '../../../notifications/services/notification-rule.service';
import { TagService } from '../../../tag/tag.service';
import { WorkspaceService } from '../../../workspace/workspace.service';
import { IncidentExternalIssueService } from '../services/incident-external-issue.service';
import { IntegrationDeliveryService } from '../services/integration-delivery.service';
import { IntegrationTargetService } from '../../../notifications/services/integration-target.service';
import { IncidentIntegrationListener } from './incident-integration.listener';

const failing = () => jest.fn().mockRejectedValue(new Error('database is down'));

const brokenListener = () =>
  new IncidentIntegrationListener(
    { findAllByWorkspaceId: failing() } as unknown as NotificationRuleService,
    { findByIdsAndWorkspaceId: failing() } as unknown as IntegrationTargetService,
    { findLinkedTargetIds: failing() } as unknown as IncidentExternalIssueService,
    {
      enqueue: failing(),
      findTargetIdsWithPendingCreate: failing(),
    } as unknown as IntegrationDeliveryService,
    { findNamesByMonitorId: failing() } as unknown as TagService,
    { findById: failing() } as unknown as WorkspaceService,
    { get: jest.fn() } as unknown as ConfigService
  );

const incident = {
  id: 'incident-1',
  workspaceId: 'ws-1',
  monitorId: 'monitor-1',
  severity: IncidentSeverity.SEV1,
} as never;

describe('IncidentIntegrationListener', () => {
  it('never throws when its dependencies fail', async () => {
    const listener = brokenListener();

    await expect(
      listener.handleOpened({
        workspaceId: 'ws-1',
        incident,
        monitor: { id: 'monitor-1', environment: MonitorEnvironment.PRODUCTION } as never,
      })
    ).resolves.toBeUndefined();
    await expect(
      listener.handleResolved({
        workspaceId: 'ws-1',
        incident,
        monitor: {} as never,
        durationSeconds: 60,
      })
    ).resolves.toBeUndefined();
    await expect(
      listener.handleAcknowledged({
        workspaceId: 'ws-1',
        incident,
        acknowledgedById: 'user-1',
        eventId: 'event-1',
      })
    ).resolves.toBeUndefined();
    await expect(
      listener.handleTimeline({
        workspaceId: 'ws-1',
        incident,
        event: { id: 'event-2', type: IncidentEventType.COMMENTED, message: 'hi' } as never,
        actor: { firstName: 'Ada', lastName: null } as never,
      })
    ).resolves.toBeUndefined();
  });

  it('never syncs internal notes', async () => {
    const enqueue = jest.fn();
    const listener = new IncidentIntegrationListener(
      {} as NotificationRuleService,
      {} as IntegrationTargetService,
      {
        findLinkedTargetIds: jest.fn().mockResolvedValue(['t1']),
      } as unknown as IncidentExternalIssueService,
      {
        enqueue,
        findTargetIdsWithPendingCreate: jest.fn().mockResolvedValue([]),
      } as unknown as IntegrationDeliveryService,
      {} as TagService,
      {} as WorkspaceService,
      { get: jest.fn() } as unknown as ConfigService
    );

    await listener.handleTimeline({
      workspaceId: 'ws-1',
      incident,
      event: { id: 'event-3', type: IncidentEventType.NOTED, message: 'internal' } as never,
      actor: {} as never,
    });

    expect(enqueue).not.toHaveBeenCalled();
  });
});

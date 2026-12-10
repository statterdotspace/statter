import { EntityManager, Repository } from 'typeorm';
import {
  IncidentSeverity,
  IncidentTrigger,
  MonitorEnvironment,
  NotificationChannel,
  NotificationRuleOrm,
} from '@statter/database';
import { NotificationRuleService } from './notification-rule.service';
import { NotificationsDispatcher } from '../notifications.dispatcher';
import { NotificationsService } from './notifications.service';
import { IncidentEventService } from '../../incident/incident-event.service';
import { NotificationPayload } from '../types/notification.types';

const queryBuilderMock = () => {
  const builder = {
    update: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    execute: jest.fn().mockResolvedValue({ affected: 1 }),
  };
  return builder;
};

describe('NotificationRuleService.removeIntegrationTargetIds', () => {
  it('drops every target in one statement and disables rules left routing nowhere', async () => {
    const builder = queryBuilderMock();
    const repo = { createQueryBuilder: jest.fn(() => builder) };
    const service = new NotificationRuleService(repo as unknown as Repository<NotificationRuleOrm>);

    await service.removeIntegrationTargetIds('ws-1', ['t1', 't2']);

    expect(builder.execute).toHaveBeenCalledTimes(1);
    const set = builder.set.mock.calls[0][0] as Record<string, () => string>;
    expect(set.integrationTargetIds()).toContain('<> ALL(CAST(:targetIds AS uuid[]))');
    expect(set.enabled()).toBe(
      'CASE WHEN cardinality(notification_ids) = 0 AND integration_target_ids <@ CAST(:targetIds AS uuid[]) THEN false ELSE enabled END'
    );
    expect(builder.where).toHaveBeenCalledWith('workspace_id = :workspaceId', {
      workspaceId: 'ws-1',
    });
    expect(builder.andWhere).toHaveBeenCalledWith(expect.any(String), { targetIds: ['t1', 't2'] });
  });

  it('runs inside the caller transaction when given one', async () => {
    const builder = queryBuilderMock();
    const ownRepo = { createQueryBuilder: jest.fn(() => builder) };
    const txRepo = { createQueryBuilder: jest.fn(() => builder) };
    const manager = { getRepository: jest.fn(() => txRepo) } as unknown as EntityManager;
    const service = new NotificationRuleService(
      ownRepo as unknown as Repository<NotificationRuleOrm>
    );

    await service.removeIntegrationTargetIds('ws-1', ['t1'], manager);

    expect(txRepo.createQueryBuilder).toHaveBeenCalled();
    expect(ownRepo.createQueryBuilder).not.toHaveBeenCalled();
  });

  it('does nothing without targets', async () => {
    const repo = { createQueryBuilder: jest.fn() };
    const service = new NotificationRuleService(repo as unknown as Repository<NotificationRuleOrm>);

    await service.removeIntegrationTargetIds('ws-1', []);

    expect(repo.createQueryBuilder).not.toHaveBeenCalled();
  });
});

describe('after a target is deleted, SEV1 notifications are still delivered', () => {
  const rule = (overrides: Partial<NotificationRuleOrm>) =>
    ({
      id: 'rule',
      name: 'rule',
      enabled: true,
      order: 0,
      conditions: {},
      notificationIds: [],
      integrationTargetIds: [],
      escalationPolicyId: null,
      continueEvaluating: false,
      ...overrides,
    }) as NotificationRuleOrm;

  const deliverWith = async (rules: NotificationRuleOrm[]) => {
    const send = jest.fn().mockResolvedValue(undefined);
    const notificationsService = {
      findEnabledByIds: jest.fn((_ws: string, ids: string[]) =>
        Promise.resolve(
          ids.map((id) => ({
            id,
            channel: NotificationChannel.EMAIL,
            config: {},
            quietHours: null,
          }))
        )
      ),
      findEnabledByWorkspaceId: jest.fn().mockResolvedValue([]),
    };
    const providers = Array.from({ length: 16 }, () => ({ send }));
    const dispatcher = new (NotificationsDispatcher as unknown as new (
      ...args: unknown[]
    ) => NotificationsDispatcher)(
      notificationsService as unknown as NotificationsService,
      { findAllByWorkspaceId: jest.fn().mockResolvedValue(rules) },
      { record: jest.fn() } as unknown as IncidentEventService,
      ...providers
    );

    await dispatcher.dispatchIncident({
      incident: {
        id: 'incident-1',
        workspaceId: 'ws-1',
        severity: IncidentSeverity.SEV1,
        trigger: IncidentTrigger.AVAILABILITY,
        monitorId: 'monitor-1',
      } as never,
      monitor: { environment: MonitorEnvironment.PRODUCTION } as never,
      payload: {
        variant: 'opened',
        severity: IncidentSeverity.SEV1,
        tags: [],
      } as unknown as NotificationPayload,
    });
    return send;
  };

  const pager = rule({ id: 'pager', order: 1, notificationIds: ['n-pager'] });
  const emptied = { conditions: { severities: [IncidentSeverity.SEV1, IncidentSeverity.SEV2] } };

  it('delivers once the emptied rule is disabled by the cleanup', async () => {
    const send = await deliverWith([rule({ ...emptied, enabled: false }), pager]);

    expect(send).toHaveBeenCalledTimes(1);
  });

  it('would have been swallowed had the rule stayed enabled — the bug the cleanup prevents', async () => {
    const send = await deliverWith([rule({ ...emptied, enabled: true }), pager]);

    expect(send).not.toHaveBeenCalled();
  });
});

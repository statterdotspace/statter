// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { randomBytes } from 'crypto';
import { ConfigService } from '@nestjs/config';
import {
  IncidentEventType,
  IntegrationConnectionStatus,
  IntegrationDeliveryVariant,
  IntegrationDeliveryOrm,
  IntegrationDeliveryStatus,
  IntegrationProvider,
} from '@statter/database';
import { parseKeyring } from '@statter/utils';
import { providerError } from '../../core/lib/safe-http';
import { IncidentEventService } from '../../incident/incident-event.service';
import { AUTO_CREATE_CAP_PER_HOUR, IntegrationDeliveryRunner } from './integration-delivery.runner';
import { IssueTrackerRegistry } from './issue-tracker.registry';
import { RATE_LIMIT_MAX_DELAY_MS } from './lib/delivery-retry';
import { sealCredentials } from './lib/integration-secrets';
import { IncidentExternalIssueService } from './services/incident-external-issue.service';
import { IntegrationConnectionService } from './services/integration-connection.service';
import { IntegrationDeliveryService } from './services/integration-delivery.service';
import { IntegrationTargetService } from '../../notifications/services/integration-target.service';

const KEYRING = `k1:${randomBytes(32).toString('base64')}`;

const ISSUE = {
  externalId: '1001',
  externalKey: 'acme/api#7',
  externalUrl: 'https://github.com/acme/api/issues/7',
  state: 'open' as const,
  assignee: null,
};

const target = {
  id: 'target-1',
  workspaceId: 'ws-1',
  connectionId: 'conn-1',
  name: 'API repo',
  containerId: 'acme/api',
  enabled: true,
  config: {
    severityMapping: {},
    labels: [],
    syncComments: false,
    onResolve: 'close',
    reuseOpenIssueForMonitor: true,
    includeErrorDetails: false,
  },
};

const delivery = (overrides: Partial<IntegrationDeliveryOrm> = {}): IntegrationDeliveryOrm =>
  ({
    id: 'delivery-1',
    workspaceId: 'ws-1',
    connectionId: 'conn-1',
    targetId: 'target-1',
    incidentId: 'incident-new',
    variant: IntegrationDeliveryVariant.CREATE_ISSUE,
    status: IntegrationDeliveryStatus.IN_FLIGHT,
    dedupeKey: 'create:incident-new:target-1',
    payload: {
      title: '[SEV1] API is down',
      body: 'body',
      marker: 'statter-incident:incident-new',
      monitorId: 'monitor-1',
      origin: 'auto',
      reopenBody: 'again',
    },
    attempts: 1,
    maxAttempts: 7,
    nextAttemptAt: new Date(),
    createdAt: new Date(),
    ...overrides,
  }) as IntegrationDeliveryOrm;

const setup = (options: { keyring?: string | undefined } = {}) => {
  const keyringValue = 'keyring' in options ? options.keyring : KEYRING;
  const keyring = parseKeyring(KEYRING);

  const provider = {
    displayName: 'GitHub',
    createIssue: jest.fn().mockResolvedValue(ISSUE),
    findIssueByMarker: jest.fn().mockResolvedValue(null),
    addComment: jest.fn().mockResolvedValue(undefined),
    closeIssue: jest.fn().mockResolvedValue({ ...ISSUE, state: 'closed' }),
    getIssueState: jest.fn().mockResolvedValue(ISSUE),
  };

  const deliveryService = {
    claimDue: jest.fn(),
    updateById: jest.fn().mockResolvedValue(undefined),
    findByDedupeKey: jest.fn().mockResolvedValue(null),
  };
  const connectionService = {
    findWithSecretsByIdAndWorkspaceId: jest.fn().mockResolvedValue({
      id: 'conn-1',
      workspaceId: 'ws-1',
      provider: IntegrationProvider.GITHUB,
      status: IntegrationConnectionStatus.ACTIVE,
      baseUrl: null,
      settings: { botUserId: '99' },
      credentials: sealCredentials({ appId: '42' }, keyring),
    }),
    findByIdAndWorkspaceId: jest
      .fn()
      .mockResolvedValue({ status: IntegrationConnectionStatus.ACTIVE }),
    markNeedsReauth: jest.fn().mockResolvedValue(undefined),
    recordError: jest.fn().mockResolvedValue(undefined),
  };
  const targetService = { findByIdAndWorkspaceId: jest.fn().mockResolvedValue(target) };
  const externalIssueService = {
    findByIncidentIdAndTargetId: jest.fn().mockResolvedValue(null),
    findOpenByMonitorIdAndTargetId: jest.fn().mockResolvedValue(null),
    countAutoCreatedSince: jest.fn().mockResolvedValue(0),
    create: jest.fn().mockResolvedValue(undefined),
    updateById: jest.fn().mockResolvedValue(undefined),
  };
  const incidentEventService = { record: jest.fn().mockResolvedValue(undefined) };
  const registry = { get: jest.fn().mockReturnValue(provider) };
  const configService = { get: jest.fn().mockReturnValue(keyringValue) };

  const runner = new IntegrationDeliveryRunner(
    deliveryService as unknown as IntegrationDeliveryService,
    connectionService as unknown as IntegrationConnectionService,
    targetService as unknown as IntegrationTargetService,
    externalIssueService as unknown as IncidentExternalIssueService,
    incidentEventService as unknown as IncidentEventService,
    registry as unknown as IssueTrackerRegistry,
    configService as unknown as ConfigService
  );

  const run = async (...rows: IntegrationDeliveryOrm[]) => {
    deliveryService.claimDue.mockResolvedValueOnce(rows);
    await runner.handleTick();
  };

  const lastUpdate = () =>
    deliveryService.updateById.mock.calls.at(-1)?.[1] as Partial<IntegrationDeliveryOrm>;

  return {
    runner,
    run,
    lastUpdate,
    provider,
    deliveryService,
    connectionService,
    externalIssueService,
    incidentEventService,
  };
};

describe('IntegrationDeliveryRunner', () => {
  it('files a new issue, links it and records it on the timeline', async () => {
    const { run, provider, externalIssueService, incidentEventService, lastUpdate } = setup();

    await run(delivery());

    expect(provider.findIssueByMarker).not.toHaveBeenCalled();
    expect(provider.createIssue).toHaveBeenCalledTimes(1);
    expect(externalIssueService.create).toHaveBeenCalledWith(
      expect.objectContaining({ incidentId: 'incident-new', externalId: '1001' })
    );
    expect(incidentEventService.record).toHaveBeenCalledWith(
      expect.objectContaining({ type: IncidentEventType.EXTERNAL_ISSUE_LINKED })
    );
    expect(lastUpdate()).toMatchObject({ status: IntegrationDeliveryStatus.SUCCEEDED });
  });

  it('looks the issue up by marker on a retry instead of filing it twice', async () => {
    const { run, provider, externalIssueService } = setup();
    provider.findIssueByMarker.mockResolvedValue(ISSUE);

    await run(delivery({ attempts: 2 }));

    expect(provider.findIssueByMarker).toHaveBeenCalledWith(
      expect.anything(),
      'acme/api',
      'statter-incident:incident-new'
    );
    expect(provider.createIssue).not.toHaveBeenCalled();
    expect(externalIssueService.create).toHaveBeenCalledTimes(1);
  });

  it('looks the issue up by marker on the first attempt after a manual retry', async () => {
    const { run, provider } = setup();
    provider.findIssueByMarker.mockResolvedValue(ISSUE);

    await run(delivery({ attempts: 1, lastError: 'GitHub timed out' }));

    expect(provider.findIssueByMarker).toHaveBeenCalled();
    expect(provider.createIssue).not.toHaveBeenCalled();
  });

  describe('reusing an open issue of the same monitor', () => {
    const openLink = {
      id: 'link-old',
      incidentId: 'incident-old',
      connectionId: 'conn-1',
      externalId: '1001',
      externalKey: 'acme/api#7',
      externalUrl: ISSUE.externalUrl,
      externalState: 'open',
    };

    it('comments on it and links the new incident without moving the old link', async () => {
      const { run, provider, externalIssueService } = setup();
      externalIssueService.findOpenByMonitorIdAndTargetId.mockResolvedValue(openLink);

      await run(delivery());

      expect(provider.getIssueState).toHaveBeenCalled();
      expect(provider.addComment).toHaveBeenCalledWith(expect.anything(), openLink, 'again');
      expect(provider.createIssue).not.toHaveBeenCalled();
      expect(externalIssueService.create).toHaveBeenCalledWith(
        expect.objectContaining({ incidentId: 'incident-new', externalId: '1001' })
      );
      expect(externalIssueService.updateById).not.toHaveBeenCalledWith(
        'link-old',
        expect.objectContaining({ incidentId: expect.anything() })
      );
    });

    it('files a new issue when the tracker says the old one is closed', async () => {
      const { run, provider, externalIssueService } = setup();
      externalIssueService.findOpenByMonitorIdAndTargetId.mockResolvedValue(openLink);
      provider.getIssueState.mockResolvedValue({ ...ISSUE, state: 'closed' });

      await run(delivery());

      expect(provider.addComment).not.toHaveBeenCalled();
      expect(externalIssueService.updateById).toHaveBeenCalledWith(
        'link-old',
        expect.objectContaining({ externalState: 'closed' })
      );
      expect(provider.createIssue).toHaveBeenCalledTimes(1);
    });

    it('does not repeat the comment on a retry', async () => {
      const { run, provider, externalIssueService } = setup();
      externalIssueService.findOpenByMonitorIdAndTargetId.mockResolvedValue(openLink);

      await run(
        delivery({
          attempts: 2,
          payload: { ...delivery().payload, reuseCommentPostedFor: '1001' },
        })
      );

      expect(provider.addComment).not.toHaveBeenCalled();
      expect(externalIssueService.create).toHaveBeenCalledTimes(1);
    });
  });

  it('stops filing automatically past the hourly cap and says so on the timeline', async () => {
    const { run, provider, externalIssueService, incidentEventService, lastUpdate } = setup();
    externalIssueService.countAutoCreatedSince.mockResolvedValue(AUTO_CREATE_CAP_PER_HOUR);

    await run(delivery());

    expect(provider.createIssue).not.toHaveBeenCalled();
    expect(lastUpdate()).toMatchObject({ status: IntegrationDeliveryStatus.DEAD });
    expect(incidentEventService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        type: IncidentEventType.EXTERNAL_ISSUE_FAILED,
        message: expect.stringContaining('Not filed'),
      })
    );
  });

  it('records a dead create on the timeline without the response body', async () => {
    const { run, provider, incidentEventService, connectionService, lastUpdate } = setup();
    provider.createIssue.mockRejectedValue(
      providerError('POST api.github.com/repos/acme/api/issues responded 422', 422)
    );

    await run(delivery());

    expect(connectionService.recordError).not.toHaveBeenCalled();
    expect(lastUpdate()).toMatchObject({
      status: IntegrationDeliveryStatus.DEAD,
      lastStatusCode: 422,
    });
    expect(incidentEventService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        type: IncidentEventType.EXTERNAL_ISSUE_FAILED,
        message: 'Failed to create an issue in GitHub · API repo',
      })
    );
  });

  it('parks the connection on 401 without spending the attempt', async () => {
    const { run, provider, connectionService, lastUpdate } = setup();
    provider.createIssue.mockRejectedValue(providerError('responded 401', 401));

    await run(delivery({ attempts: 3 }));

    expect(connectionService.markNeedsReauth).toHaveBeenCalledWith('conn-1', expect.any(String));
    expect(lastUpdate()).toMatchObject({
      status: IntegrationDeliveryStatus.PENDING,
      attempts: 2,
    });
  });

  it('clamps a huge Retry-After to an hour and hands the attempt back', async () => {
    const { run, provider, lastUpdate } = setup();
    provider.createIssue.mockRejectedValue(providerError('responded 429', 429, 7 * 24 * 3600));

    const before = Date.now();
    await run(delivery({ attempts: 2 }));

    const update = lastUpdate();
    expect(update).toMatchObject({ status: IntegrationDeliveryStatus.PENDING, attempts: 1 });
    const delay = (update.nextAttemptAt as Date).getTime() - before;
    expect(delay).toBeGreaterThanOrEqual(RATE_LIMIT_MAX_DELAY_MS - 1000);
    expect(delay).toBeLessThanOrEqual(RATE_LIMIT_MAX_DELAY_MS + 5000);
  });

  it('gives up rate-limited reschedules after a day', async () => {
    const { run, provider, lastUpdate } = setup();
    provider.createIssue.mockRejectedValue(providerError('responded 429', 429, 60));

    await run(delivery({ createdAt: new Date(Date.now() - 25 * 60 * 60_000) }));

    expect(lastUpdate()).toMatchObject({ status: IntegrationDeliveryStatus.DEAD });
  });

  describe('comments and resolutions before the issue exists', () => {
    const comment = () =>
      delivery({
        id: 'delivery-2',
        variant: IntegrationDeliveryVariant.ADD_COMMENT,
        dedupeKey: 'comment:event-1:target-1',
        payload: { body: 'update' },
        attempts: 1,
      });

    it('wait for the pending create — no earlier than its own next attempt', async () => {
      const { run, deliveryService, lastUpdate } = setup();
      const createAt = new Date(Date.now() + 5 * 60_000);
      deliveryService.findByDedupeKey.mockResolvedValue({
        status: IntegrationDeliveryStatus.PENDING,
        nextAttemptAt: createAt,
      });

      await run(comment());

      expect(deliveryService.findByDedupeKey).toHaveBeenCalledWith(
        'create:incident-new:target-1',
        'ws-1'
      );
      expect(lastUpdate()).toMatchObject({
        status: IntegrationDeliveryStatus.PENDING,
        attempts: 0,
        nextAttemptAt: createAt,
      });
    });

    it('give up when the create died', async () => {
      const { run, deliveryService, lastUpdate } = setup();
      deliveryService.findByDedupeKey.mockResolvedValue({
        status: IntegrationDeliveryStatus.DEAD,
        nextAttemptAt: new Date(),
      });

      await run(comment());

      expect(lastUpdate()).toMatchObject({ status: IntegrationDeliveryStatus.DEAD });
    });

    it('give up waiting after a day', async () => {
      const { run, deliveryService, lastUpdate } = setup();
      deliveryService.findByDedupeKey.mockResolvedValue({
        status: IntegrationDeliveryStatus.PENDING,
        nextAttemptAt: new Date(),
      });

      await run({ ...comment(), createdAt: new Date(Date.now() - 25 * 60 * 60_000) });

      expect(lastUpdate()).toMatchObject({ status: IntegrationDeliveryStatus.DEAD });
    });
  });

  describe('resolving', () => {
    const resolve = (payload: Record<string, unknown> = {}) =>
      delivery({
        variant: IntegrationDeliveryVariant.RESOLVE_ISSUE,
        dedupeKey: 'resolve:incident-new:target-1',
        payload: { body: 'resolved', close: true, ...payload },
      });
    const link = { id: 'link-1', externalId: '1001', externalKey: 'acme/api#7' };

    it('remembers the posted comment when only the close fails', async () => {
      const { run, provider, externalIssueService, deliveryService } = setup();
      externalIssueService.findByIncidentIdAndTargetId.mockResolvedValue(link);
      provider.closeIssue.mockRejectedValue(providerError('responded 502', 502));

      await run(resolve());

      expect(provider.addComment).toHaveBeenCalledTimes(1);
      expect(deliveryService.updateById).toHaveBeenCalledWith(
        'delivery-1',
        expect.objectContaining({ payload: expect.objectContaining({ commentPosted: true }) })
      );
    });

    it('only closes on the retry', async () => {
      const { run, provider, externalIssueService, lastUpdate } = setup();
      externalIssueService.findByIncidentIdAndTargetId.mockResolvedValue(link);

      await run(resolve({ commentPosted: true }));

      expect(provider.addComment).not.toHaveBeenCalled();
      expect(provider.closeIssue).toHaveBeenCalledTimes(1);
      expect(lastUpdate()).toMatchObject({ status: IntegrationDeliveryStatus.SUCCEEDED });
    });
  });

  it('claims nothing while the keyring is missing — no attempt is spent', async () => {
    const { runner, deliveryService } = setup({ keyring: undefined });

    await runner.handleTick();

    expect(deliveryService.claimDue).not.toHaveBeenCalled();
  });

  it('hands a delivery back when its connection stopped being active', async () => {
    const { run, connectionService, provider, lastUpdate } = setup();
    connectionService.findByIdAndWorkspaceId.mockResolvedValue({
      status: IntegrationConnectionStatus.SUSPENDED,
    });

    await run(delivery({ attempts: 2 }));

    expect(provider.createIssue).not.toHaveBeenCalled();
    expect(lastUpdate()).toMatchObject({ status: IntegrationDeliveryStatus.PENDING, attempts: 1 });
  });
});

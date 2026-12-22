// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { createHmac } from 'crypto';
import { IntegrationConnectionStatus, IntegrationProvider } from '@statter/database';
import { RedisService } from '../../../core/modules/redis/redis.service';
import { IncidentEventService } from '../../../incident/incident-event.service';
import { IssueTrackerRegistry } from '../issue-tracker.registry';
import { GithubWebhookParser } from '../providers/github/github.webhook-parser';
import { GitlabWebhookParser } from '../providers/gitlab/gitlab.webhook-parser';
import { IncidentExternalIssueService } from '../services/incident-external-issue.service';
import { IntegrationConnectionService } from '../services/integration-connection.service';
import { IntegrationWebhookController } from './integration-webhook.controller';

const SECRET = 'hook-secret';

const connection = (status: IntegrationConnectionStatus) => ({
  id: 'conn-1',
  workspaceId: 'ws-1',
  provider: IntegrationProvider.GITHUB,
  status,
  externalAccountId: '777',
  settings: { authVariant: 'github_app' },
});

const setup = () => {
  const connectionService = {
    markNeedsReauth: jest.fn().mockResolvedValue(undefined),
    updateById: jest.fn().mockResolvedValue(undefined),
    restoreFromNeedsReauth: jest.fn().mockResolvedValue(undefined),
  };
  const externalIssues = {
    findAllByConnectionIdAndExternalId: jest.fn().mockResolvedValue([]),
    updateById: jest.fn(),
  };
  const redis = {
    setIfAbsent: jest.fn().mockResolvedValue(true),
    del: jest.fn().mockResolvedValue(undefined),
  };
  const controller = new IntegrationWebhookController(
    {
      get: () => ({ displayName: 'GitHub', webhook: new GithubWebhookParser() }),
    } as unknown as IssueTrackerRegistry,
    externalIssues as unknown as IncidentExternalIssueService,
    { record: jest.fn() } as unknown as IncidentEventService,
    redis as unknown as RedisService,
    connectionService as unknown as IntegrationConnectionService
  );

  const send = (status: IntegrationConnectionStatus, body: object, event = 'installation') => {
    const rawBody = Buffer.from(JSON.stringify(body));
    return controller.handle(
      connection(status) as never,
      {
        headers: {
          'x-github-event': event,
          'x-github-delivery': `d-${Math.random()}`,
          'x-hub-signature-256': `sha256=${createHmac('sha256', SECRET).update(rawBody).digest('hex')}`,
        },
        query: {},
        rawBody,
        body,
      } as never
    );
  };

  return { send, connectionService, externalIssues };
};

describe('IntegrationWebhookController installation events', () => {
  it.each([
    ['deleted', /uninstalled/],
    ['suspend', /suspended/],
  ])('parks the connection when the app is %s', async (action, message) => {
    const { send, connectionService } = setup();

    await send(IntegrationConnectionStatus.ACTIVE, { action, installation: { id: 777 } });

    expect(connectionService.markNeedsReauth).toHaveBeenCalledWith(
      'conn-1',
      expect.stringMatching(message)
    );
  });

  it('reactivates a parked connection on unsuspend', async () => {
    const { send, connectionService } = setup();

    await send(IntegrationConnectionStatus.NEEDS_REAUTH, {
      action: 'unsuspend',
      installation: { id: 777 },
    });

    expect(connectionService.restoreFromNeedsReauth).toHaveBeenCalledWith('conn-1');
  });

  it('ignores an installation that is not the connection’s own', async () => {
    const { send, connectionService } = setup();

    await send(IntegrationConnectionStatus.ACTIVE, { action: 'deleted', installation: { id: 1 } });

    expect(connectionService.markNeedsReauth).not.toHaveBeenCalled();
  });

  it('does not act on suspended or unfinished connections at all', async () => {
    const { send, connectionService } = setup();

    for (const status of [
      IntegrationConnectionStatus.SUSPENDED,
      IntegrationConnectionStatus.PENDING_SETUP,
    ]) {
      await send(status, { action: 'deleted', installation: { id: 777 } });
    }

    expect(connectionService.markNeedsReauth).not.toHaveBeenCalled();
  });

  it('leaves issue events to active connections only', async () => {
    const { send, externalIssues } = setup();

    await send(
      IntegrationConnectionStatus.NEEDS_REAUTH,
      { action: 'closed', issue: { id: 5 } },
      'issues'
    );

    expect(externalIssues.findAllByConnectionIdAndExternalId).not.toHaveBeenCalled();
  });
});

describe('IntegrationWebhookController with GitLab', () => {
  const gitlabConnection = {
    id: 'conn-1',
    workspaceId: 'ws-1',
    provider: IntegrationProvider.GITLAB,
    status: IntegrationConnectionStatus.ACTIVE,
    externalAccountId: '99',
    settings: { authVariant: 'oauth_app', botUserId: '99' },
  };

  const build = (isFirstSeen = true) => {
    const link = {
      id: 'link-1',
      incidentId: 'incident-1',
      externalKey: 'acme/api#7',
      externalUrl: 'https://gitlab.com/acme/api/-/issues/7',
      externalState: 'open',
      lastSyncedAt: null,
    };
    const externalIssues = {
      findAllByConnectionIdAndExternalId: jest.fn().mockResolvedValue([link]),
      updateById: jest.fn().mockResolvedValue(undefined),
    };
    const incidentEvents = { record: jest.fn().mockResolvedValue(undefined) };
    const redis = {
      setIfAbsent: jest.fn().mockResolvedValue(isFirstSeen),
      del: jest.fn().mockResolvedValue(undefined),
    };
    const controller = new IntegrationWebhookController(
      {
        get: () => ({ displayName: 'GitLab', webhook: new GitlabWebhookParser() }),
      } as unknown as IssueTrackerRegistry,
      externalIssues as unknown as IncidentExternalIssueService,
      incidentEvents as unknown as IncidentEventService,
      redis as unknown as RedisService,
      {} as IntegrationConnectionService
    );
    const send = (body: object) =>
      controller.handle(
        gitlabConnection as never,
        {
          headers: {
            'x-gitlab-event': 'Issue Hook',
            'x-gitlab-event-uuid': 'uuid-1',
            'x-gitlab-token': 'hook-secret',
          },
          query: {},
          rawBody: Buffer.from(JSON.stringify(body)),
          body,
        } as never
      );
    return { send, externalIssues, incidentEvents, redis };
  };

  const closed = (userId: number) => ({
    object_kind: 'issue',
    user: { id: userId, username: 'someone' },
    object_attributes: { id: 5001, action: 'close' },
  });

  it('records a closed issue on the incident timeline', async () => {
    const { send, incidentEvents } = build();

    await send(closed(7));

    expect(incidentEvents.record).toHaveBeenCalledWith(
      expect.objectContaining({
        incidentId: 'incident-1',
        message: expect.stringContaining('closed by someone'),
      })
    );
  });

  it('ignores what our own bot user did', async () => {
    const { send, incidentEvents, externalIssues } = build();

    await send(closed(99));

    expect(externalIssues.findAllByConnectionIdAndExternalId).not.toHaveBeenCalled();
    expect(incidentEvents.record).not.toHaveBeenCalled();
  });

  it('deduplicates by body hash and by the event uuid', async () => {
    const { send, redis } = build();

    await send(closed(7));

    const keys = redis.setIfAbsent.mock.calls.map((call) => call[0] as string);
    expect(keys[0]).toMatch(/:body:[0-9a-f]{64}$/);
    expect(keys[1]).toMatch(/:delivery:uuid-1$/);
  });

  it('does nothing for a replayed delivery', async () => {
    const { send, incidentEvents } = build(false);

    await send(closed(7));

    expect(incidentEvents.record).not.toHaveBeenCalled();
  });
});

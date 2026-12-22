// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { randomBytes } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { IntegrationProvider } from '@statter/database';
import { parseKeyring, sealSecretWithKeyring } from '@statter/utils';
import { sealCredentials } from '../lib/integration-secrets';
import { IssueTrackerRegistry } from '../issue-tracker.registry';
import { IntegrationConnectionService } from '../services/integration-connection.service';
import { IntegrationTargetService } from '../../../notifications/services/integration-target.service';
import { IntegrationWebhookListener } from './integration-webhook.listener';

const keys = `k1:${randomBytes(32).toString('base64')}`;
const keyring = parseKeyring(keys);

const target = (overrides: Record<string, unknown> = {}) => ({
  id: 'target-1',
  containerId: 'acme/api',
  config: { syncComments: false },
  ...overrides,
});

const setup = (
  webhookBaseUrl = 'https://api.example.com',
  provider: object | null = undefined as never
) => {
  const gitlab = provider ?? {
    registerWebhook: jest.fn().mockResolvedValue('31'),
    updateWebhook: jest.fn().mockResolvedValue(undefined),
    removeWebhook: jest.fn().mockResolvedValue(undefined),
  };
  const connectionService = {
    findWithSecretsByIdAndWorkspaceId: jest.fn().mockResolvedValue({
      id: 'conn-1',
      workspaceId: 'ws-1',
      provider: IntegrationProvider.GITLAB,
      baseUrl: null,
      settings: {},
      externalAccountId: '99',
      credentials: sealCredentials({ appId: 'app-id-1' }, keyring),
      webhookSecret: sealSecretWithKeyring('hook-secret', keyring),
    }),
  };
  const targetService = {
    findByIdAndConnectionIdAndWorkspaceId: jest.fn().mockResolvedValue(target()),
    findAllByConnectionIdAndWorkspaceId: jest.fn().mockResolvedValue([]),
    updateById: jest.fn().mockResolvedValue(undefined),
  };
  const config = {
    get: jest.fn((key: string) =>
      key === 'integrations.secretsKeys'
        ? keys
        : key === 'integrations.webhookBaseUrl'
          ? webhookBaseUrl
          : undefined
    ),
  };
  const listener = new IntegrationWebhookListener(
    connectionService as unknown as IntegrationConnectionService,
    targetService as unknown as IntegrationTargetService,
    { get: () => gitlab } as unknown as IssueTrackerRegistry,
    config as unknown as ConfigService
  );
  return { listener, gitlab: gitlab as Record<string, jest.Mock>, targetService };
};

const created = { workspaceId: 'ws-1', connectionId: 'conn-1', targetId: 'target-1' };

describe('IntegrationWebhookListener', () => {
  it('registers a hook when a target is created and remembers its id', async () => {
    const { listener, gitlab, targetService } = setup();

    await listener.handleTargetCreated(created);

    expect(gitlab.registerWebhook).toHaveBeenCalledWith(
      expect.objectContaining({ connectionId: 'conn-1' }),
      'acme/api',
      'https://api.example.com/api/integrations/webhooks/gitlab/conn-1',
      'hook-secret'
    );
    expect(targetService.updateById).toHaveBeenCalledWith('target-1', {
      config: { syncComments: false, webhookId: '31' },
    });
  });

  it.each([
    'http://localhost:4000',
    'http://api.example.com',
    'http://127.0.0.1:4000',
    'http://10.0.0.5',
    'https://api.internal',
    'http://[::1]:4000',
  ])('silently skips registration for a webhook base of %s', async (base) => {
    const { listener, gitlab } = setup(base);

    await listener.handleTargetCreated(created);

    expect(gitlab.registerWebhook).not.toHaveBeenCalled();
  });

  it('keeps the target when registration fails and never throws', async () => {
    const { listener, gitlab, targetService } = setup();
    gitlab.registerWebhook.mockRejectedValue(new Error('403 Forbidden: secret detail'));

    await expect(listener.handleTargetCreated(created)).resolves.toBeUndefined();
    expect(targetService.updateById).not.toHaveBeenCalled();
  });

  it('does nothing for a provider without webhook registration', async () => {
    const { listener, targetService } = setup('https://api.example.com', {});

    await listener.handleTargetCreated(created);

    expect(targetService.findByIdAndConnectionIdAndWorkspaceId).not.toHaveBeenCalled();
  });

  it('removes the hooks of deleted targets and ignores failures', async () => {
    const { listener, gitlab } = setup();
    gitlab.removeWebhook.mockRejectedValueOnce(new Error('404'));

    await expect(
      listener.handleTargetsRemoved({
        workspaceId: 'ws-1',
        connectionId: 'conn-1',
        hooks: [
          { containerId: 'acme/api', hookId: '31' },
          { containerId: 'acme/site', hookId: '32' },
        ],
      })
    ).resolves.toBeUndefined();

    expect(gitlab.removeWebhook).toHaveBeenCalledTimes(2);
    expect(gitlab.removeWebhook).toHaveBeenLastCalledWith(expect.anything(), 'acme/site', '32');
  });

  it('removes hooks even when the base URL is not public — they may predate it', async () => {
    const { listener, gitlab } = setup('http://localhost:4000');

    await listener.handleTargetsRemoved({
      workspaceId: 'ws-1',
      connectionId: 'conn-1',
      hooks: [{ containerId: 'acme/api', hookId: '31' }],
    });

    expect(gitlab.removeWebhook).toHaveBeenCalledTimes(1);
  });

  it('updates the hooks with the new secret on rotation and registers missing ones', async () => {
    const { listener, gitlab, targetService } = setup();
    targetService.findAllByConnectionIdAndWorkspaceId.mockResolvedValue([
      target({ id: 'a', config: { webhookId: '31' } }),
      target({ id: 'b', containerId: 'acme/site', config: {} }),
    ]);

    await listener.handleSecretRotated({ workspaceId: 'ws-1', connectionId: 'conn-1' });

    expect(gitlab.updateWebhook).toHaveBeenCalledWith(
      expect.anything(),
      'acme/api',
      '31',
      expect.stringContaining('/webhooks/gitlab/conn-1'),
      'hook-secret'
    );
    expect(gitlab.registerWebhook).toHaveBeenCalledWith(
      expect.anything(),
      'acme/site',
      expect.any(String),
      'hook-secret'
    );
  });

  it('registers a fresh hook when the old one is gone', async () => {
    const { listener, gitlab, targetService } = setup();
    gitlab.updateWebhook.mockRejectedValue(new Error('404'));
    targetService.findAllByConnectionIdAndWorkspaceId.mockResolvedValue([
      target({ config: { webhookId: '31' } }),
    ]);

    await listener.handleSecretRotated({ workspaceId: 'ws-1', connectionId: 'conn-1' });

    expect(gitlab.registerWebhook).toHaveBeenCalledTimes(1);
  });
});

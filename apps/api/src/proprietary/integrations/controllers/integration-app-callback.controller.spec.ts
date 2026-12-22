// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { randomBytes } from 'crypto';
import { IntegrationConnectionStatus, IntegrationProvider } from '@statter/database';
import { openSecretWithKeyring, parseKeyring } from '@statter/utils';
import { providerError } from '../../../core/lib/safe-http';
import { GithubAppService } from '../providers/github/github-app.service';
import { IntegrationConnectionService } from '../services/integration-connection.service';
import { IntegrationStateService } from '../services/integration-state.service';
import { openCredentials, sealCredentials } from '../lib/integration-secrets';
import { IntegrationAppCallbackController } from './integration-app-callback.controller';

const keys = `k1:${randomBytes(32).toString('base64')}`;
const keyring = parseKeyring(keys);

const workspace = {
  id: 'ws-1',
  slug: 'acme',
  subscription: { plan: 'business', status: 'active' },
};
const user = { id: 'user-1', email: 'u@example.com' };
const connection = {
  id: 'conn-1',
  workspaceId: 'ws-1',
  provider: IntegrationProvider.GITHUB,
  name: 'GitHub App (setup not finished)',
  status: IntegrationConnectionStatus.PENDING_SETUP,
  baseUrl: null,
  settings: { authVariant: 'github_app' },
};

const conversion = {
  id: 42,
  slug: 'statter-acme-1a2b',
  client_id: 'Iv1.abc',
  client_secret: 'client-secret',
  webhook_secret: 'hook-secret',
  pem: '-----BEGIN RSA PRIVATE KEY-----\nxx\n-----END RSA PRIVATE KEY-----',
  html_url: 'https://github.com/apps/statter-acme-1a2b',
};

const setup = () => {
  const connectionService = {
    updateById: jest.fn().mockResolvedValue(undefined),
    updateIfStatusIn: jest
      .fn()
      .mockImplementation((_id, _statuses, changes) =>
        Promise.resolve({ ...connection, ...changes })
      ),
    activateWithinLimit: jest
      .fn()
      .mockImplementation((_id, _ws, changes) =>
        Promise.resolve({ ...connection, ...changes, status: IntegrationConnectionStatus.ACTIVE })
      ),
    findWithSecretsByIdAndWorkspaceId: jest.fn().mockResolvedValue({
      ...connection,
      externalAccountId: null,
      credentials: sealCredentials(
        { appId: '42', slug: 'statter-acme-1a2b', privateKey: 'pem' },
        keyring
      ),
    }),
  };
  const stateService = { issue: jest.fn().mockResolvedValue('state-2') };
  const githubApp = {
    convertManifest: jest.fn().mockResolvedValue(conversion),
    verifyInstallation: jest.fn().mockResolvedValue({ accountName: 'acme', botUserId: '5150' }),
    invalidateToken: jest.fn().mockResolvedValue(undefined),
  };
  const eventEmitter = { emit: jest.fn() };
  const config = {
    get: jest.fn((key: string) =>
      key === 'integrations.secretsKeys'
        ? keys
        : key === 'app.frontendUrl'
          ? 'https://app.example.com'
          : undefined
    ),
  };

  const controller = new IntegrationAppCallbackController(
    connectionService as unknown as IntegrationConnectionService,
    stateService as unknown as IntegrationStateService,
    githubApp as unknown as GithubAppService,
    config as unknown as ConfigService,
    eventEmitter as unknown as EventEmitter2
  );
  return { controller, connectionService, stateService, githubApp, eventEmitter };
};

const call = (fn: Promise<unknown>) => fn.catch((error: unknown) => error);

describe('IntegrationAppCallbackController.manifestCallback', () => {
  it('stores the app sealed and sends the browser to install it', async () => {
    const { controller, connectionService, stateService } = setup();

    const result = await controller.manifestCallback(
      'abcdef123456',
      workspace as never,
      user as never,
      connection as never
    );

    expect(result.url).toBe(
      'https://github.com/apps/statter-acme-1a2b/installations/new?state=state-2'
    );
    expect(stateService.issue).toHaveBeenCalledWith(
      expect.objectContaining({ purpose: 'install', userId: 'user-1', workspaceId: 'ws-1' })
    );

    const changes = connectionService.updateById.mock.calls[0][1] as {
      credentials: string;
      webhookSecret: string;
      settings: Record<string, unknown>;
    };
    expect(changes.credentials).not.toContain('client-secret');
    expect(openCredentials(changes.credentials, keyring)).toMatchObject({
      appId: '42',
      slug: 'statter-acme-1a2b',
      clientSecret: 'client-secret',
      privateKey: conversion.pem,
    });
    expect(openSecretWithKeyring(changes.webhookSecret, keyring)).toBe('hook-secret');
    expect(changes.settings).toMatchObject({ appSlug: 'statter-acme-1a2b' });
    expect(JSON.stringify(changes.settings)).not.toContain('client-secret');
  });

  it('stores nothing when GitHub refuses the conversion', async () => {
    const { controller, connectionService, githubApp } = setup();
    githubApp.convertManifest.mockRejectedValue(providerError('responded 404', 404));

    const error = await call(
      controller.manifestCallback(
        'abcdef123456',
        workspace as never,
        user as never,
        connection as never
      )
    );

    expect(error).toMatchObject({ response: 'conversion_failed' });
    expect(connectionService.updateById).not.toHaveBeenCalled();
  });

  it('rejects a malformed code before calling GitHub', async () => {
    const { controller, githubApp } = setup();

    const error = await call(
      controller.manifestCallback('../../x', workspace as never, user as never, connection as never)
    );

    expect(error).toMatchObject({ response: 'invalid_code' });
    expect(githubApp.convertManifest).not.toHaveBeenCalled();
  });
});

describe('IntegrationAppCallbackController.installationCallback', () => {
  const run = (controller: IntegrationAppCallbackController, installationId = '777') =>
    controller.installationCallback(
      installationId,
      workspace as never,
      user as never,
      connection as never,
      { ip: '127.0.0.1', get: () => 'jest' } as never
    );

  it('activates the connection and sends the browser back', async () => {
    const { controller, connectionService, githubApp, eventEmitter } = setup();

    const result = await run(controller);

    expect(githubApp.verifyInstallation).toHaveBeenCalledWith(
      expect.objectContaining({ externalAccountId: '777' }),
      '777'
    );
    expect(connectionService.activateWithinLimit).toHaveBeenCalledWith(
      'conn-1',
      'ws-1',
      expect.objectContaining({
        externalAccountId: '777',
        externalAccountName: 'acme',
        settings: expect.objectContaining({ botUserId: '5150' }),
      }),
      10
    );
    expect(result.url).toBe('https://app.example.com/acme/integrations?connected=github');
    expect(eventEmitter.emit).toHaveBeenCalledWith(
      'audit.record',
      expect.objectContaining({ action: 'integration.connected' })
    );
  });

  it('answers 403 and stores nothing for an installation of someone else', async () => {
    const { controller, connectionService, githubApp, eventEmitter } = setup();
    githubApp.verifyInstallation.mockRejectedValue(providerError('responded 404', 404));

    const error = await call(run(controller));

    expect(error).toMatchObject({ response: 'installation_not_owned', status: 403 });
    expect(connectionService.activateWithinLimit).not.toHaveBeenCalled();
    expect(connectionService.updateById).not.toHaveBeenCalled();
    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });

  it('refuses a non-numeric installation id without calling GitHub', async () => {
    const { controller, githubApp } = setup();

    const error = await call(run(controller, '1/../2'));

    expect(error).toMatchObject({ status: 403 });
    expect(githubApp.verifyInstallation).not.toHaveBeenCalled();
  });

  it('does not activate past the plan limit', async () => {
    const { controller, connectionService } = setup();
    connectionService.activateWithinLimit.mockResolvedValue(null);

    await expect(call(run(controller))).resolves.toMatchObject({ response: 'plan_limit' });
  });

  it('restores a connection that needed a reconnect without counting it against the limit', async () => {
    const { controller, connectionService, githubApp, eventEmitter } = setup();

    await controller.installationCallback(
      '777',
      workspace as never,
      user as never,
      { ...connection, status: IntegrationConnectionStatus.NEEDS_REAUTH } as never,
      { ip: '127.0.0.1', get: () => 'jest' } as never
    );

    expect(connectionService.activateWithinLimit).not.toHaveBeenCalled();
    expect(connectionService.updateIfStatusIn).toHaveBeenCalledWith(
      'conn-1',
      [IntegrationConnectionStatus.NEEDS_REAUTH],
      expect.objectContaining({
        status: IntegrationConnectionStatus.ACTIVE,
        externalAccountId: '777',
      })
    );
    expect(githubApp.invalidateToken).toHaveBeenCalledWith('conn-1');
    expect(eventEmitter.emit).toHaveBeenCalledWith(
      'audit.record',
      expect.objectContaining({ action: 'integration.updated' })
    );
  });
});

// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { randomBytes } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { IntegrationConnectionStatus, IntegrationProvider } from '@statter/database';
import { parseKeyring } from '@statter/utils';
import { providerError } from '../../../core/lib/safe-http';
import { openCredentials, sealCredentials } from '../lib/integration-secrets';
import { GitlabAuthService } from '../providers/gitlab/gitlab-auth.service';
import { IntegrationConnectionService } from '../services/integration-connection.service';
import { IntegrationGitlabCallbackController } from './integration-gitlab-callback.controller';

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
  provider: IntegrationProvider.GITLAB,
  name: 'GitLab',
  status: IntegrationConnectionStatus.PENDING_SETUP,
  baseUrl: 'https://gitlab.example.com',
  settings: { authVariant: 'oauth_app', groups: ['acme'] },
};
const tokens = { accessToken: 'at_1', refreshToken: 'rt_1', expiresAt: Date.now() + 7_200_000 };

const setup = () => {
  const stored = sealCredentials({ v: 1, appId: 'app-id-1', clientSecret: 'app-secret' }, keyring);
  const connectionService = {
    findWithSecretsByIdAndWorkspaceId: jest
      .fn()
      .mockResolvedValue({ ...connection, credentials: stored }),
    findAllByWorkspaceId: jest
      .fn()
      .mockResolvedValue([{ ...connection, status: IntegrationConnectionStatus.NEEDS_REAUTH }]),
    activateWithinLimit: jest
      .fn()
      .mockImplementation((_id, _ws, changes) =>
        Promise.resolve({ ...connection, ...changes, status: IntegrationConnectionStatus.ACTIVE })
      ),
    updateIfStatusIn: jest
      .fn()
      .mockImplementation((_id, _statuses, changes) =>
        Promise.resolve({ ...connection, ...changes })
      ),
  };
  const gitlabAuth = {
    exchangeCode: jest.fn().mockResolvedValue(tokens),
    fetchUser: jest.fn().mockResolvedValue({ id: '99', username: 'statter-bot' }),
  };
  const eventEmitter = { emit: jest.fn() };
  const config = {
    get: jest.fn((key: string) =>
      key === 'integrations.secretsKeys'
        ? keys
        : key === 'integrations.callbackBaseUrl'
          ? 'https://api.example.com'
          : key === 'app.frontendUrl'
            ? 'https://app.example.com'
            : undefined
    ),
  };

  const controller = new IntegrationGitlabCallbackController(
    connectionService as unknown as IntegrationConnectionService,
    gitlabAuth as unknown as GitlabAuthService,
    config as unknown as ConfigService,
    eventEmitter as unknown as EventEmitter2
  );

  const run = (purpose: 'oauth' | 'reauth' = 'oauth', code: string | null = 'abcdef123456') =>
    controller.callback(
      code ?? undefined,
      workspace as never,
      user as never,
      connection as never,
      { purpose, data: 'verifier-1' },
      {
        ip: '127.0.0.1',
        get: () => 'jest',
      } as never
    );

  return { run, connectionService, gitlabAuth, eventEmitter };
};

const call = (fn: Promise<unknown>) => fn.catch((error: unknown) => error);

describe('IntegrationGitlabCallbackController', () => {
  it('exchanges the code with PKCE, seals the tokens and activates the connection', async () => {
    const { run, connectionService, gitlabAuth, eventEmitter } = setup();

    const result = await run();

    expect(gitlabAuth.exchangeCode).toHaveBeenCalledWith('https://gitlab.example.com', {
      clientId: 'app-id-1',
      clientSecret: 'app-secret',
      redirectUri: 'https://api.example.com/api/integrations/connect/gitlab/callback',
      code: 'abcdef123456',
      verifier: 'verifier-1',
    });
    expect(gitlabAuth.fetchUser).toHaveBeenCalledWith('https://gitlab.example.com', 'at_1');

    const [id, workspaceId, changes, max] = connectionService.activateWithinLimit.mock.calls[0] as [
      string,
      string,
      { credentials: string },
      number,
    ];
    expect([id, workspaceId, max]).toEqual(['conn-1', 'ws-1', 10]);
    expect(changes.credentials).not.toContain('at_1');
    expect(changes.credentials).not.toContain('app-secret');
    expect(openCredentials(changes.credentials, keyring)).toMatchObject({
      v: 1,
      appId: 'app-id-1',
      clientSecret: 'app-secret',
      accessToken: 'at_1',
      refreshToken: 'rt_1',
    });
    expect(changes).toMatchObject({
      externalAccountId: '99',
      externalAccountName: 'statter-bot',
      settings: { authVariant: 'oauth_app', groups: ['acme'], botUserId: '99' },
    });
    expect(result.url).toBe('https://app.example.com/acme/integrations?connected=gitlab');

    const audit = eventEmitter.emit.mock.calls[0];
    expect(audit[1]).toMatchObject({ action: 'integration.connected' });
    expect(JSON.stringify(audit[1])).not.toMatch(/at_1|rt_1|app-secret/);
  });

  it('stores nothing when GitLab refuses the code', async () => {
    const { run, connectionService, gitlabAuth, eventEmitter } = setup();
    gitlabAuth.exchangeCode.mockRejectedValue(providerError('responded 400', 400));

    await expect(call(run())).resolves.toMatchObject({
      response: 'oauth_exchange_failed',
      status: 422,
    });
    expect(connectionService.activateWithinLimit).not.toHaveBeenCalled();
    expect(connectionService.updateIfStatusIn).not.toHaveBeenCalled();
    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });

  it('stores nothing when the identity cannot be read', async () => {
    const { run, connectionService, gitlabAuth } = setup();
    gitlabAuth.fetchUser.mockRejectedValue(providerError('responded 401', 401));

    await expect(call(run())).resolves.toMatchObject({ response: 'oauth_identity_failed' });
    expect(connectionService.activateWithinLimit).not.toHaveBeenCalled();
  });

  it('does not activate past the plan limit', async () => {
    const { run, connectionService } = setup();
    connectionService.activateWithinLimit.mockResolvedValue(null);

    await expect(call(run())).resolves.toMatchObject({ response: 'plan_limit' });
  });

  it.each(['', null, '../x', 'a b'])('rejects the code %p before calling GitLab', async (code) => {
    const { run, gitlabAuth } = setup();

    await expect(call(run('oauth', code))).resolves.toMatchObject({
      response: 'invalid_code',
    });
    expect(gitlabAuth.exchangeCode).not.toHaveBeenCalled();
  });

  it('reactivates the same connection on reauthorization, keeping the app credentials', async () => {
    const { run, connectionService, eventEmitter } = setup();

    await run('reauth');

    expect(connectionService.activateWithinLimit).not.toHaveBeenCalled();
    const [id, statuses, changes] = connectionService.updateIfStatusIn.mock.calls[0] as [
      string,
      string[],
      { status: string; credentials: string },
    ];
    expect(id).toBe('conn-1');
    expect(statuses).toEqual([
      IntegrationConnectionStatus.ACTIVE,
      IntegrationConnectionStatus.NEEDS_REAUTH,
    ]);
    expect(changes.status).toBe(IntegrationConnectionStatus.ACTIVE);
    expect(openCredentials(changes.credentials, keyring)).toMatchObject({
      appId: 'app-id-1',
      accessToken: 'at_1',
    });
    expect(eventEmitter.emit.mock.calls[0][1]).toMatchObject({ action: 'integration.updated' });
  });

  it('keeps a reauthorized connection suspended when the plan no longer covers it', async () => {
    const { run, connectionService } = setup();
    connectionService.findAllByWorkspaceId.mockResolvedValue([
      { ...connection, id: 'older', status: IntegrationConnectionStatus.ACTIVE },
      ...Array.from({ length: 9 }, (_, index) => ({
        ...connection,
        id: `c${index}`,
        status: IntegrationConnectionStatus.ACTIVE,
      })),
      { ...connection, status: IntegrationConnectionStatus.NEEDS_REAUTH },
    ]);

    await run('reauth');

    expect(connectionService.updateIfStatusIn.mock.calls[0][2]).toMatchObject({
      status: IntegrationConnectionStatus.SUSPENDED,
      settings: { suspendedFrom: 'active' },
    });
  });

  it('refuses a reauthorization that lost a race with a suspension', async () => {
    const { run, connectionService } = setup();
    connectionService.updateIfStatusIn.mockResolvedValue(null);

    await expect(run('reauth')).rejects.toMatchObject({ response: 'state_invalid', status: 409 });
  });
});

// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { randomBytes } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { IntegrationConnectionStatus, IntegrationProvider } from '@statter/database';
import { openSecretWithKeyring, parseKeyring } from '@statter/utils';
import { openCredentials } from '../lib/integration-secrets';
import { IntegrationConnectionService } from '../services/integration-connection.service';
import { GithubAppService } from '../providers/github/github-app.service';
import { IntegrationStateService } from '../services/integration-state.service';
import { IntegrationConnectController } from './integration-connect.controller';

const keys = `k1:${randomBytes(32).toString('base64')}`;
const keyring = parseKeyring(keys);

const setup = () => {
  const connectionService = {
    createPending: jest
      .fn()
      .mockImplementation((params) => Promise.resolve({ id: 'conn-1', ...params })),
  };
  const stateService = { issue: jest.fn().mockResolvedValue('signed-state') };
  const config = {
    get: jest.fn((key: string) =>
      key === 'integrations.secretsKeys'
        ? keys
        : key === 'integrations.callbackBaseUrl'
          ? 'https://api.example.com'
          : undefined
    ),
  };
  const controller = new IntegrationConnectController(
    connectionService as unknown as IntegrationConnectionService,
    config as unknown as ConfigService,
    stateService as unknown as IntegrationStateService,
    { invalidateToken: jest.fn() } as unknown as GithubAppService
  );
  return { controller, connectionService, stateService };
};

const dto = {
  name: 'Statter GitLab',
  applicationId: 'app-id-12345',
  applicationSecret: 'gloas-secret-value',
  groups: ['acme'],
};

describe('IntegrationConnectController.startOauthApp', () => {
  it('creates an unfinished connection with sealed application credentials', async () => {
    const { controller, connectionService } = setup();

    await controller.startOauthApp(
      IntegrationProvider.GITLAB,
      { id: 'ws-1' } as never,
      { id: 'user-1' } as never,
      dto
    );

    const created = connectionService.createPending.mock.calls[0][0] as {
      credentials: string;
      webhookSecret: string;
    };
    expect(created).toMatchObject({
      workspaceId: 'ws-1',
      provider: IntegrationProvider.GITLAB,
      status: IntegrationConnectionStatus.PENDING_SETUP,
      baseUrl: null,
      settings: { authVariant: 'oauth_app', groups: ['acme'] },
    });
    expect(created.credentials).not.toContain('gloas-secret-value');
    expect(openCredentials(created.credentials, keyring)).toMatchObject({
      v: 1,
      appId: 'app-id-12345',
      clientSecret: 'gloas-secret-value',
    });
    expect(openSecretWithKeyring(created.webhookSecret, keyring)).toHaveLength(43);
  });

  it('returns the authorize URL with PKCE and keeps the verifier out of it', async () => {
    const { controller, stateService } = setup();

    const result = await controller.startOauthApp(
      IntegrationProvider.GITLAB,
      { id: 'ws-1' } as never,
      { id: 'user-1' } as never,
      { ...dto, baseUrl: 'https://gitlab.example.com' }
    );

    const url = new URL(result.url);
    expect(url.origin + url.pathname).toBe('https://gitlab.example.com/oauth/authorize');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: 'app-id-12345',
      redirect_uri: 'https://api.example.com/api/integrations/connect/gitlab/callback',
      response_type: 'code',
      state: 'signed-state',
      scope: 'api read_user',
      code_challenge_method: 'S256',
    });

    const [params, verifier] = stateService.issue.mock.calls[0];
    expect(params).toMatchObject({ purpose: 'oauth', connectionId: 'conn-1', userId: 'user-1' });
    expect(verifier).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(result.url).not.toContain(verifier);
    expect(url.searchParams.get('code_challenge')).not.toBe(verifier);
    expect(JSON.stringify(result)).not.toContain('gloas-secret-value');
  });

  it('treats an explicit gitlab.com as the cloud, not a self-managed instance', async () => {
    const { controller, connectionService } = setup();

    await controller.startOauthApp(
      IntegrationProvider.GITLAB,
      { id: 'ws-1' } as never,
      { id: 'user-1' } as never,
      { ...dto, baseUrl: 'https://gitlab.com' }
    );

    expect(connectionService.createPending.mock.calls[0][0].baseUrl).toBeNull();
  });
});

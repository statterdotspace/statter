// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { randomBytes } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { parseKeyring } from '@statter/utils';
import {
  getProviderStatus,
  isProviderError,
  providerError,
  safeRequest,
} from '../../../../core/lib/safe-http';
import { RedisService } from '../../../../core/modules/redis/redis.service';
import { openCredentials, sealCredentials } from '../../lib/integration-secrets';
import { IntegrationConnectionService } from '../../services/integration-connection.service';
import { IntegrationCredentials, ProviderContext } from '../issue-tracker-provider.interface';
import { GitlabAuthService, refreshLockKey } from './gitlab-auth.service';

jest.mock('../../../../core/lib/safe-http', () => ({
  ...jest.requireActual('../../../../core/lib/safe-http'),
  safeRequest: jest.fn(),
}));

const request = safeRequest as jest.Mock;
const keys = `k1:${randomBytes(32).toString('base64')}`;
const keyring = parseKeyring(keys);

const HOUR = 60 * 60 * 1000;

const credentials = (overrides: Partial<IntegrationCredentials> = {}): IntegrationCredentials => ({
  v: 1,
  appId: 'app-id-1',
  clientSecret: 'app-secret',
  accessToken: 'at_old',
  refreshToken: 'rt_old',
  expiresAt: Date.now() + HOUR,
  ...overrides,
});

const setup = (stored: IntegrationCredentials, lockAvailable = true) => {
  let dbCredentials = stored;
  const connectionService = {
    findWithSecretsByIdAndWorkspaceId: jest.fn(() =>
      Promise.resolve({ credentials: sealCredentials(dbCredentials, keyring) })
    ),
    updateById: jest.fn((_id: string, changes: { credentials: string }) => {
      dbCredentials = openCredentials(changes.credentials, keyring);
      return Promise.resolve();
    }),
  };
  const redis = {
    setIfAbsent: jest.fn().mockResolvedValue(lockAvailable),
    del: jest.fn().mockResolvedValue(undefined),
  };
  const config = { get: jest.fn().mockReturnValue(keys) };

  const service = new GitlabAuthService(
    redis as unknown as RedisService,
    connectionService as unknown as IntegrationConnectionService,
    config as unknown as ConfigService
  );
  const context = (creds: IntegrationCredentials): ProviderContext => ({
    connectionId: 'conn-1',
    workspaceId: 'ws-1',
    baseUrl: null,
    settings: {},
    credentials: creds,
  });

  return { service, context, connectionService, redis, db: () => dbCredentials };
};

const tokensResponse = (suffix: string) => ({
  data: { access_token: `at_${suffix}`, refresh_token: `rt_${suffix}`, expires_in: 7200 },
});

beforeEach(() => request.mockReset());

describe('GitlabAuthService.getAccessToken', () => {
  it('uses a token that has more than five minutes left without touching anything', async () => {
    const { service, context, redis } = setup(credentials());

    await expect(service.getAccessToken(context(credentials()))).resolves.toBe('at_old');
    expect(request).not.toHaveBeenCalled();
    expect(redis.setIfAbsent).not.toHaveBeenCalled();
  });

  it('refreshes near expiry and saves the rotated refresh token immediately', async () => {
    const expiring = credentials({ expiresAt: Date.now() + 60_000 });
    const { service, context, connectionService, redis, db } = setup(expiring);
    request.mockResolvedValue(tokensResponse('new'));

    await expect(service.getAccessToken(context(expiring))).resolves.toBe('at_new');

    expect(request.mock.calls[0][0]).toMatchObject({
      method: 'POST',
      url: 'https://gitlab.com/oauth/token',
      data: {
        grant_type: 'refresh_token',
        refresh_token: 'rt_old',
        client_id: 'app-id-1',
        client_secret: 'app-secret',
      },
    });
    expect(connectionService.updateById).toHaveBeenCalledTimes(1);
    expect(db()).toMatchObject({
      accessToken: 'at_new',
      refreshToken: 'rt_new',
      appId: 'app-id-1',
    });
    expect(db().expiresAt).toBeGreaterThan(Date.now() + HOUR);
    expect(redis.setIfAbsent).toHaveBeenCalledWith(refreshLockKey('conn-1'), '1', 30_000);
    expect(redis.del).toHaveBeenCalledWith(refreshLockKey('conn-1'));
  });

  it('uses what a concurrent refresh already saved instead of refreshing again', async () => {
    const expiring = credentials({ expiresAt: Date.now() + 60_000 });
    const { service, context } = setup(
      credentials({ accessToken: 'at_other', refreshToken: 'rt_other' })
    );

    await expect(service.getAccessToken(context(expiring))).resolves.toBe('at_other');
    expect(request).not.toHaveBeenCalled();
  });

  it('refreshes after a 401 even when the stored token still looks valid', async () => {
    const { service, context, db } = setup(credentials());
    request.mockResolvedValue(tokensResponse('after401'));

    await expect(service.getAccessToken(context(credentials()), 'at_old')).resolves.toBe(
      'at_after401'
    );
    expect(db().refreshToken).toBe('rt_after401');
  });

  it('does not refresh after a 401 when someone else already replaced the token', async () => {
    const { service, context } = setup(credentials({ accessToken: 'at_newer' }));

    await expect(service.getAccessToken(context(credentials()), 'at_old')).resolves.toBe(
      'at_newer'
    );
    expect(request).not.toHaveBeenCalled();
  });

  describe('when another worker holds the refresh lock', () => {
    it('reads the refreshed credentials from the database', async () => {
      const expiring = credentials({ expiresAt: Date.now() + 60_000 });
      const { service, context, redis } = setup(
        credentials({ accessToken: 'at_peer', refreshToken: 'rt_peer' }),
        false
      );

      await expect(service.getAccessToken(context(expiring))).resolves.toBe('at_peer');
      expect(request).not.toHaveBeenCalled();
      expect(redis.del).not.toHaveBeenCalled();
    });

    it('gives up with a retryable error when nothing new appears', async () => {
      jest.useFakeTimers();
      const expiring = credentials({ expiresAt: Date.now() + 60_000 });
      const { service, context } = setup(expiring, false);

      const pending = service.getAccessToken(context(expiring)).catch((error: unknown) => error);
      await jest.advanceTimersByTimeAsync(5_000);
      const error = await pending;
      jest.useRealTimers();

      expect(isProviderError(error)).toBe(true);
      expect(getProviderStatus(error)).toBeNull();
      expect(request).not.toHaveBeenCalled();
    });
  });

  it.each([400, 401, 403])(
    'reports a refresh rejected with %s as a rejected credential',
    async (status) => {
      const expiring = credentials({ expiresAt: Date.now() + 60_000 });
      const { service, context, connectionService, redis } = setup(expiring);
      request.mockRejectedValue(providerError(`responded ${status}`, status));

      await expect(service.getAccessToken(context(expiring))).rejects.toMatchObject({
        status: 401,
      });
      expect(connectionService.updateById).not.toHaveBeenCalled();
      expect(redis.del).toHaveBeenCalledWith(refreshLockKey('conn-1'));
    }
  );

  it('keeps a server error retryable', async () => {
    const expiring = credentials({ expiresAt: Date.now() + 60_000 });
    const { service, context } = setup(expiring);
    request.mockRejectedValue(providerError('responded 502', 502));

    await expect(service.getAccessToken(context(expiring))).rejects.toMatchObject({ status: 502 });
  });

  it('cannot refresh credentials that were never authorized', async () => {
    const empty = credentials({
      refreshToken: undefined,
      accessToken: undefined,
      expiresAt: undefined,
    });
    const { service, context } = setup(empty);

    await expect(service.getAccessToken(context(empty))).rejects.toMatchObject({ status: 401 });
  });
});

describe('GitlabAuthService.exchangeCode', () => {
  it('sends the PKCE verifier and returns timestamps, never logging tokens', async () => {
    const { service } = setup(credentials());
    request.mockResolvedValue(tokensResponse('first'));

    const tokens = await service.exchangeCode('https://gitlab.example.com', {
      clientId: 'app-id-1',
      clientSecret: 'app-secret',
      redirectUri: 'https://api.example.com/api/integrations/connect/gitlab/callback',
      code: 'code123456',
      verifier: 'verifier-1',
    });

    expect(request.mock.calls[0][0]).toMatchObject({
      url: 'https://gitlab.example.com/oauth/token',
      data: { grant_type: 'authorization_code', code_verifier: 'verifier-1', code: 'code123456' },
    });
    expect(tokens).toMatchObject({ accessToken: 'at_first', refreshToken: 'rt_first' });
    expect(tokens.expiresAt).toBeGreaterThan(Date.now());
  });
});

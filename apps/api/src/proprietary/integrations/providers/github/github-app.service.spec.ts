// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { generateKeyPairSync } from 'crypto';
import { providerError, safeRequest } from '../../../../core/lib/safe-http';
import { RedisService } from '../../../../core/modules/redis/redis.service';
import { ProviderContext } from '../issue-tracker-provider.interface';
import {
  GithubAppService,
  INSTALLATION_TOKEN_TTL_MS,
  installationTokenCacheKey,
} from './github-app.service';

jest.mock('../../../../core/lib/safe-http', () => ({
  ...jest.requireActual('../../../../core/lib/safe-http'),
  safeRequest: jest.fn(),
}));

const request = safeRequest as jest.Mock;
const { privateKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});

const context: ProviderContext = {
  connectionId: 'conn-1',
  externalAccountId: '777',
  baseUrl: null,
  settings: {},
  credentials: { appId: '42', slug: 'statter-x', privateKey },
};

const setup = () => {
  const store = new Map<string, string>();
  const redis = {
    get: jest.fn((key: string) => Promise.resolve(store.get(key) ?? null)),
    set: jest.fn((key: string, value: string) => {
      store.set(key, value);
      return Promise.resolve();
    }),
    del: jest.fn((key: string) => {
      store.delete(key);
      return Promise.resolve();
    }),
  };
  return { service: new GithubAppService(redis as unknown as RedisService), redis, store };
};

beforeEach(() => request.mockReset());

describe('GithubAppService installation tokens', () => {
  it('mints a token with the app JWT and caches it for 50 minutes', async () => {
    const { service, redis } = setup();
    request.mockResolvedValue({ data: { token: 'ghs_a' } });

    await expect(service.getInstallationToken(context)).resolves.toBe('ghs_a');

    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        url: 'https://api.github.com/app/installations/777/access_tokens',
        headers: expect.objectContaining({ Authorization: expect.stringMatching(/^Bearer ey/) }),
      })
    );
    expect(redis.set).toHaveBeenCalledWith(
      installationTokenCacheKey('conn-1'),
      'ghs_a',
      INSTALLATION_TOKEN_TTL_MS
    );
    expect(INSTALLATION_TOKEN_TTL_MS).toBe(50 * 60 * 1000);
  });

  it('serves the cached token without calling GitHub', async () => {
    const { service, store } = setup();
    store.set(installationTokenCacheKey('conn-1'), 'ghs_cached');

    await expect(service.getInstallationToken(context)).resolves.toBe('ghs_cached');
    expect(request).not.toHaveBeenCalled();
  });

  it('mints a fresh one when asked to refresh', async () => {
    const { service, store } = setup();
    store.set(installationTokenCacheKey('conn-1'), 'ghs_old');
    request.mockResolvedValue({ data: { token: 'ghs_new' } });

    await expect(service.getInstallationToken(context, true)).resolves.toBe('ghs_new');
  });

  it('reports a vanished installation as a rejected credential', async () => {
    const { service } = setup();
    request.mockRejectedValue(providerError('responded 404', 404));

    await expect(service.getInstallationToken(context)).rejects.toMatchObject({ status: 401 });
  });
});

describe('GithubAppService.verifyInstallation', () => {
  it('refuses an installation of another app', async () => {
    const { service } = setup();
    request.mockResolvedValue({
      data: { id: 777, app_id: 999, account: { login: 'acme', id: 1 } },
    });

    await expect(service.verifyInstallation(context, '777')).rejects.toMatchObject({ status: 404 });
  });

  it('returns the account and the bot user of an installation of this app', async () => {
    const { service } = setup();
    request
      .mockResolvedValueOnce({ data: { id: 777, app_id: 42, account: { login: 'acme', id: 1 } } })
      .mockResolvedValueOnce({ data: { token: 'ghs_a' } })
      .mockResolvedValueOnce({ data: { id: 5150 } });

    await expect(service.verifyInstallation(context, '777')).resolves.toEqual({
      accountName: 'acme',
      botUserId: '5150',
    });
    expect(request).toHaveBeenLastCalledWith(
      expect.objectContaining({ url: 'https://api.github.com/users/statter-x%5Bbot%5D' })
    );
  });
});

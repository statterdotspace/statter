// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { IntegrationAuthVariant } from '@statter/database';
import { providerError, safeRequest } from '../../../../core/lib/safe-http';
import { ProviderContext } from '../issue-tracker-provider.interface';
import { GithubAppService } from './github-app.service';
import { GithubIssueTrackerProvider } from './github.issue-tracker-provider';
import { GithubWebhookParser } from './github.webhook-parser';

jest.mock('../../../../core/lib/safe-http', () => ({
  ...jest.requireActual('../../../../core/lib/safe-http'),
  safeRequest: jest.fn(),
}));

const request = safeRequest as jest.Mock;

const setup = () => {
  const app = {
    getInstallationToken: jest.fn().mockResolvedValue('ghs_first'),
    invalidateToken: jest.fn().mockResolvedValue(undefined),
    fetchInstallation: jest.fn(),
  };
  const provider = new GithubIssueTrackerProvider(
    new GithubWebhookParser(),
    app as unknown as GithubAppService
  );
  return { provider, app };
};

const appContext: ProviderContext = {
  connectionId: 'conn-1',
  externalAccountId: '777',
  baseUrl: null,
  settings: { authVariant: IntegrationAuthVariant.GITHUB_APP },
  credentials: {},
};

const authorizationOf = (call: number) =>
  (request.mock.calls[call][0].headers as Record<string, string>).Authorization;

beforeEach(() => request.mockReset());

describe('GithubIssueTrackerProvider with a GitHub App', () => {
  it('lists the installation repositories with the installation token', async () => {
    const { provider } = setup();
    request.mockResolvedValue({
      data: {
        repositories: [
          { full_name: 'acme/api', has_issues: true, archived: false, private: true },
          { full_name: 'acme/old', has_issues: true, archived: true, private: true },
        ],
      },
    });

    await expect(provider.listContainers(appContext)).resolves.toEqual([
      { id: 'acme/api', name: 'acme/api', isPrivate: true },
    ]);
    expect(request.mock.calls[0][0].url).toBe('https://api.github.com/installation/repositories');
    expect(authorizationOf(0)).toBe('Bearer ghs_first');
  });

  it('pages through up to three pages of 100 when searching', async () => {
    const { provider } = setup();
    const page = (names: string[]) => ({
      data: {
        repositories: Array.from({ length: 100 }, (_, index) => ({
          full_name: names[index] ?? `acme/filler-${index}`,
          has_issues: true,
          archived: false,
          private: true,
        })),
      },
    });
    request
      .mockResolvedValueOnce(page([]))
      .mockResolvedValueOnce(page([]))
      .mockResolvedValueOnce(page(['acme/needle-api']))
      .mockResolvedValue(page([]));

    const result = await provider.listContainers(appContext, 'needle');

    expect(result.map((repo) => repo.id)).toEqual(['acme/needle-api']);
    expect(request).toHaveBeenCalledTimes(3);
    expect(request.mock.calls.map((call) => call[0].params.page)).toEqual([1, 2, 3]);
  });

  it('reads one page when not searching', async () => {
    const { provider } = setup();
    request.mockResolvedValue({
      data: {
        repositories: Array.from({ length: 100 }, (_, index) => ({
          full_name: `acme/r${index}`,
          has_issues: true,
          archived: false,
          private: false,
        })),
      },
    });

    const result = await provider.listContainers(appContext);

    expect(result).toHaveLength(50);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('refreshes the token once on 401 and retries', async () => {
    const { provider, app } = setup();
    app.getInstallationToken.mockResolvedValueOnce('ghs_stale').mockResolvedValueOnce('ghs_fresh');
    request
      .mockRejectedValueOnce(providerError('responded 401', 401))
      .mockResolvedValueOnce({ data: { full_name: 'acme/api', private: true } });

    await expect(provider.describeContainer(appContext, 'acme/api')).resolves.toMatchObject({
      isPrivate: true,
    });

    expect(app.invalidateToken).toHaveBeenCalledWith('conn-1');
    expect(app.getInstallationToken).toHaveBeenLastCalledWith(appContext, true);
    expect(authorizationOf(0)).toBe('Bearer ghs_stale');
    expect(authorizationOf(1)).toBe('Bearer ghs_fresh');
  });

  it('gives up after a second 401 so the delivery can park the connection', async () => {
    const { provider } = setup();
    request.mockRejectedValue(providerError('responded 401', 401));

    await expect(provider.describeContainer(appContext, 'acme/api')).rejects.toMatchObject({
      status: 401,
    });
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('does not retry other failures', async () => {
    const { provider, app } = setup();
    request.mockRejectedValue(providerError('responded 500', 500));

    await expect(provider.describeContainer(appContext, 'acme/api')).rejects.toMatchObject({
      status: 500,
    });
    expect(app.invalidateToken).not.toHaveBeenCalled();
  });

  it('tests the connection through the installation', async () => {
    const { provider, app } = setup();
    app.fetchInstallation.mockResolvedValue({ account: { login: 'acme' } });

    await expect(
      provider.testConnection({
        ...appContext,
        settings: { ...appContext.settings, botUserId: '5150' },
      })
    ).resolves.toEqual({ accountName: 'acme', botUserId: '5150' });
  });
});

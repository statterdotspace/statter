// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { IntegrationAuthVariant } from '@statter/database';
import { HttpException } from '@nestjs/common';
import {
  getProviderStatus,
  getRetryAfterSeconds,
  isProviderError,
  providerError,
  safeRequest,
} from '../../../../core/lib/safe-http';
import { ProviderContext } from '../issue-tracker-provider.interface';
import { GitlabAuthService } from './gitlab-auth.service';
import { GitlabIssueTrackerProvider, parseGitlabProject } from './gitlab.issue-tracker-provider';
import { GitlabWebhookParser } from './gitlab.webhook-parser';

jest.mock('../../../../core/lib/safe-http', () => ({
  ...jest.requireActual('../../../../core/lib/safe-http'),
  safeRequest: jest.fn(),
}));

const request = safeRequest as jest.Mock;

const setup = () => {
  const auth = { getAccessToken: jest.fn().mockResolvedValue('at_first') };
  const provider = new GitlabIssueTrackerProvider(
    new GitlabWebhookParser(),
    auth as unknown as GitlabAuthService
  );
  return { provider, auth };
};

const oauthContext = (overrides: Partial<ProviderContext> = {}): ProviderContext => ({
  connectionId: 'conn-1',
  workspaceId: 'ws-1',
  baseUrl: null,
  settings: { authVariant: IntegrationAuthVariant.OAUTH_APP, botUserId: '99' },
  credentials: {},
  ...overrides,
});

const lastCall = (index = request.mock.calls.length - 1) => request.mock.calls[index][0];
const issue = (overrides: Record<string, unknown> = {}) => ({
  id: 5001,
  iid: 7,
  web_url: 'https://gitlab.com/acme/api/-/issues/7',
  state: 'opened',
  description: 'x <!-- statter-incident:abc -->',
  author: { id: 99 },
  assignees: [],
  ...overrides,
});

beforeEach(() => request.mockReset());

describe('GitlabIssueTrackerProvider', () => {
  it('identifies the token owner', async () => {
    const { provider } = setup();
    request.mockResolvedValue({ data: { id: 99, username: 'statter-bot' } });

    await expect(provider.testConnection(oauthContext())).resolves.toEqual({
      accountName: 'statter-bot',
      botUserId: '99',
    });
    expect(lastCall().url).toBe('https://gitlab.com/api/v4/user');
    expect(lastCall().headers.Authorization).toBe('Bearer at_first');
  });

  describe('projects', () => {
    const projects = [
      { id: 1, path_with_namespace: 'acme/api', visibility: 'private', issues_enabled: true },
      { id: 2, path_with_namespace: 'acme/site', visibility: 'public', issues_enabled: true },
      { id: 3, path_with_namespace: 'other/tool', visibility: 'internal', issues_enabled: true },
      { id: 4, path_with_namespace: 'acme/off', visibility: 'private', issues_enabled: false },
      { id: 5, path_with_namespace: 'acme/old', visibility: 'private', archived: true },
    ];

    it('lists member projects with issues, not archived, with visibility', async () => {
      const { provider } = setup();
      request.mockResolvedValue({ data: projects });

      const result = await provider.listContainers(oauthContext(), ' api ');

      expect(result.map((project) => project.id)).toEqual(['acme/api', 'acme/site', 'other/tool']);
      expect(result.map((project) => project.isPrivate)).toEqual([true, false, true]);
      expect(lastCall().url).toBe('https://gitlab.com/api/v4/projects');
      expect(lastCall().params).toMatchObject({
        membership: 'true',
        min_access_level: 20,
        search: 'api',
        order_by: 'last_activity_at',
      });
    });

    const groupContext = (groups: string[]) =>
      oauthContext({ settings: { authVariant: IntegrationAuthVariant.OAUTH_APP, groups } });

    it('queries each configured group, with subgroups, instead of filtering a membership page', async () => {
      const { provider } = setup();
      request.mockResolvedValueOnce({ data: [projects[0], projects[1]] });
      request.mockResolvedValueOnce({ data: [projects[1], projects[2]] });

      const result = await provider.listContainers(groupContext(['acme', 'team/sub']), 'api');

      expect(result.map((project) => project.id)).toEqual(['acme/api', 'acme/site', 'other/tool']);
      expect(lastCall(0).url).toBe('https://gitlab.com/api/v4/groups/acme/projects');
      expect(lastCall(1).url).toBe('https://gitlab.com/api/v4/groups/team%2Fsub/projects');
      expect(lastCall(0).params).toMatchObject({
        include_subgroups: 'true',
        simple: 'false',
        search: 'api',
        archived: 'false',
      });
    });

    it('refuses a project outside the configured groups', async () => {
      const { provider } = setup();
      request.mockResolvedValue({
        data: { id: 3, path_with_namespace: 'Other/tool', visibility: 'private' },
      });

      await expect(
        provider.describeContainer(groupContext(['acme']), 'acme/redirected')
      ).rejects.toMatchObject({ status: 422 });
      await expect(
        provider.createIssue(groupContext(['acme']), 'other/tool', {
          title: 't',
          body: 'b',
          labels: [],
          priority: null,
        })
      ).rejects.toMatchObject({ status: 422 });
      expect(request).toHaveBeenCalledTimes(1);
    });

    it('accepts a project of a configured group regardless of case', async () => {
      const { provider } = setup();
      request.mockResolvedValue({
        data: { id: 1, path_with_namespace: 'Acme/Api', visibility: 'private' },
      });

      await expect(
        provider.describeContainer(groupContext(['acme']), 'acme/api')
      ).resolves.toMatchObject({ id: 'Acme/Api' });
    });

    it('describes one project and reads its labels', async () => {
      const { provider } = setup();
      request.mockResolvedValueOnce({
        data: { id: 1, path_with_namespace: 'acme/api', visibility: 'public' },
      });
      request.mockResolvedValueOnce({ data: [{ name: 'incident' }] });

      await expect(provider.describeContainer(oauthContext(), 'acme/api')).resolves.toEqual({
        id: 'acme/api',
        name: 'acme/api',
        isPrivate: false,
      });
      expect(lastCall(0).url).toBe('https://gitlab.com/api/v4/projects/acme%2Fapi');

      await expect(provider.listFieldOptions(oauthContext(), 'acme/api')).resolves.toMatchObject({
        labels: [{ id: 'incident', name: 'incident' }],
      });
    });
  });

  describe('issues', () => {
    it('files an issue with labels and the severity label', async () => {
      const { provider } = setup();
      request.mockResolvedValue({ data: issue() });

      const created = await provider.createIssue(oauthContext(), 'acme/api', {
        title: '[SEV1] API is down',
        body: 'body',
        labels: ['incident'],
        priority: 'sev1',
      });

      expect(created).toEqual({
        externalId: '5001',
        externalKey: 'acme/api#7',
        externalUrl: 'https://gitlab.com/acme/api/-/issues/7',
        state: 'open',
        assignee: null,
      });
      expect(lastCall()).toMatchObject({
        method: 'POST',
        url: 'https://gitlab.com/api/v4/projects/acme%2Fapi/issues',
        data: { title: '[SEV1] API is down', description: 'body', labels: 'incident,sev1' },
      });
    });

    it('comments, closes and reads state through the issue iid', async () => {
      const { provider } = setup();
      const ref = { externalId: '5001', externalKey: 'acme/api#7' };
      request.mockResolvedValue({
        data: issue({ state: 'closed', assignees: [{ username: 'ada' }] }),
      });

      await provider.addComment(oauthContext(), ref, 'hello');
      expect(lastCall()).toMatchObject({
        method: 'POST',
        url: 'https://gitlab.com/api/v4/projects/acme%2Fapi/issues/7/notes',
        data: { body: 'hello' },
      });

      await expect(provider.closeIssue(oauthContext(), ref)).resolves.toMatchObject({
        state: 'closed',
        assignee: 'ada',
      });
      expect(lastCall()).toMatchObject({ method: 'PUT', data: { state_event: 'close' } });

      await expect(provider.getIssueState(oauthContext(), ref)).resolves.toMatchObject({
        state: 'closed',
      });
    });

    it('finds an issue by marker only when the bot authored it', async () => {
      const { provider } = setup();
      request.mockResolvedValue({
        data: [
          issue({ id: 1, iid: 1, author: { id: 5 } }),
          issue({ id: 2, iid: 2, author: { id: 99 }, description: 'no marker here' }),
          issue({ id: 3, iid: 3, author: { id: 99 } }),
        ],
      });

      const found = await provider.findIssueByMarker(
        oauthContext(),
        'acme/api',
        'statter-incident:abc'
      );

      expect(found?.externalId).toBe('3');
      expect(lastCall().params).toMatchObject({
        search: 'statter-incident:abc',
        in: 'description',
        state: 'all',
      });
    });

    it('finds nothing when the bot user is unknown', async () => {
      const { provider } = setup();

      await expect(
        provider.findIssueByMarker(
          oauthContext({ settings: { authVariant: IntegrationAuthVariant.OAUTH_APP } }),
          'acme/api',
          'statter-incident:abc'
        )
      ).resolves.toBeNull();
      expect(request).not.toHaveBeenCalled();
    });
  });

  describe('webhooks', () => {
    it('registers a verified-SSL issues hook with the connection secret', async () => {
      const { provider } = setup();
      request.mockResolvedValue({ data: { id: 31 } });

      await expect(
        provider.registerWebhook(
          oauthContext(),
          'acme/api',
          'https://api.example.com/hook',
          's3cret'
        )
      ).resolves.toBe('31');

      expect(lastCall()).toMatchObject({
        method: 'POST',
        url: 'https://gitlab.com/api/v4/projects/acme%2Fapi/hooks',
        data: {
          url: 'https://api.example.com/hook',
          token: 's3cret',
          issues_events: true,
          push_events: false,
          enable_ssl_verification: true,
        },
      });
    });

    it('updates and removes a hook by numeric id only', async () => {
      const { provider } = setup();
      request.mockResolvedValue({ data: {} });

      await provider.updateWebhook(oauthContext(), 'acme/api', '31', 'https://x/hook', 's');
      expect(lastCall().url).toBe('https://gitlab.com/api/v4/projects/acme%2Fapi/hooks/31');

      await provider.removeWebhook(oauthContext(), 'acme/api', '31');
      expect(lastCall().method).toBe('DELETE');

      await expect(
        provider.removeWebhook(oauthContext(), 'acme/api', '31/../../x')
      ).rejects.toMatchObject({ status: 422 });
    });
  });

  describe('input validation', () => {
    it.each([
      'acme',
      '../etc/passwd',
      'acme/../api',
      'acme//api',
      '/acme/api',
      'acme/api?x=1',
      'a b/c',
    ])('refuses %p as a project', (value) => {
      expect(() => parseGitlabProject(value)).toThrow(HttpException);
      try {
        parseGitlabProject(value);
      } catch (error) {
        expect(isProviderError(error)).toBe(true);
        expect(getProviderStatus(error)).toBe(422);
      }
    });

    it.each(['acme/api', 'group/sub/project', 'my.group/my-app_2'])('accepts %p', (value) => {
      expect(parseGitlabProject(value)).toBe(value);
    });
  });

  describe('authentication', () => {
    it('refreshes once on 401 and retries with the new token', async () => {
      const { provider, auth } = setup();
      auth.getAccessToken.mockResolvedValueOnce('at_stale').mockResolvedValueOnce('at_fresh');
      request
        .mockRejectedValueOnce(providerError('responded 401', 401))
        .mockResolvedValueOnce({ data: { id: 99, username: 'bot' } });

      await provider.testConnection(oauthContext());

      expect(auth.getAccessToken).toHaveBeenLastCalledWith(expect.anything(), 'at_stale');
      expect(lastCall(0).headers.Authorization).toBe('Bearer at_stale');
      expect(lastCall(1).headers.Authorization).toBe('Bearer at_fresh');
    });

    it('gives up after the second 401 so the delivery can park the connection', async () => {
      const { provider } = setup();
      request.mockRejectedValue(providerError('responded 401', 401));

      await expect(provider.testConnection(oauthContext())).rejects.toMatchObject({ status: 401 });
      expect(request).toHaveBeenCalledTimes(2);
    });

    it('does not retry other failures', async () => {
      const { provider } = setup();
      request.mockRejectedValue(providerError('responded 500', 500));

      await expect(provider.testConnection(oauthContext())).rejects.toMatchObject({ status: 500 });
      expect(request).toHaveBeenCalledTimes(1);
    });

    it('lets a rate limit through for the runner to schedule', async () => {
      const { provider } = setup();
      request.mockRejectedValue(providerError('responded 429', 429, 120));

      const error = await provider
        .testConnection(oauthContext())
        .catch((caught: unknown) => caught);

      expect(getProviderStatus(error)).toBe(429);
      expect(getRetryAfterSeconds(error)).toBe(120);
    });
  });
});

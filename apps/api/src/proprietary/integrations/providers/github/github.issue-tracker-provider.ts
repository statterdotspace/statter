// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Injectable } from '@nestjs/common';
import { IntegrationAuthVariant, IntegrationProvider } from '@statter/database';
import {
  getProviderStatus,
  providerError,
  safeRequest,
  SafeRequestConfig,
} from '../../../../core/lib/safe-http';
import {
  ConnectionIdentity,
  CreateIssueInput,
  ExternalContainer,
  ExternalFieldOptions,
  ExternalIssue,
  ExternalIssueRef,
  IIssueTrackerProvider,
  ProviderContext,
} from '../issue-tracker-provider.interface';
import { getGithubApiUrl } from './github-api-url';
import { GithubAppService } from './github-app.service';
import { GithubWebhookParser } from './github.webhook-parser';

const PAGE_SIZE = 100;
const MAX_CONTAINERS = 50;
const MAX_SEARCH_PAGES = 3;

const REPO_PART = /^[A-Za-z0-9_.-]{1,100}$/;

interface GithubRepo {
  full_name: string;
  has_issues: boolean;
  archived: boolean;
  private: boolean;
}

interface GithubLabel {
  name: string;
}

interface GithubIssue {
  id: number;
  number: number;
  html_url: string;
  state: 'open' | 'closed';
  assignee: { login: string } | null;
  user?: { id: number } | null;
  pull_request?: unknown;
  repository_url?: string;
}

interface RepoRef {
  owner: string;
  repo: string;
}

export const parseGithubRepo = (containerId: string): RepoRef => {
  const [owner, repo, ...rest] = containerId.split('/');
  if (rest.length || !owner || !repo || !REPO_PART.test(owner) || !REPO_PART.test(repo)) {
    throw providerError('Not a GitHub repository (expected owner/repo)', 422);
  }
  if (owner === '.' || owner === '..' || repo === '.' || repo === '..') {
    throw providerError('Not a GitHub repository (expected owner/repo)', 422);
  }
  return { owner, repo };
};

export const parseGithubIssueKey = (externalKey: string): RepoRef & { number: number } => {
  const match = /^(.+)#(\d+)$/.exec(externalKey);
  if (!match) throw providerError('Not a GitHub issue reference', 422);
  return { ...parseGithubRepo(match[1]), number: Number(match[2]) };
};

@Injectable()
export class GithubIssueTrackerProvider implements IIssueTrackerProvider {
  readonly provider = IntegrationProvider.GITHUB;
  readonly displayName = 'GitHub';
  readonly authVariants = [IntegrationAuthVariant.GITHUB_APP];

  constructor(
    readonly webhook: GithubWebhookParser,
    private readonly githubApp: GithubAppService
  ) {}

  async testConnection(context: ProviderContext): Promise<ConnectionIdentity> {
    const installation = await this.githubApp.fetchInstallation(
      context,
      context.externalAccountId ?? ''
    );
    return {
      accountName: installation.account?.login ?? '',
      botUserId: context.settings.botUserId ?? null,
    };
  }

  async listContainers(context: ProviderContext, query?: string): Promise<ExternalContainer[]> {
    const needle = query?.trim().toLowerCase();
    const maxPages = needle ? MAX_SEARCH_PAGES : 1;
    const found: GithubRepo[] = [];

    for (let page = 1; page <= maxPages && found.length < MAX_CONTAINERS; page++) {
      const { data } = await this.request<{ repositories: GithubRepo[] }>(context, {
        method: 'GET',
        path: '/installation/repositories',
        params: { per_page: PAGE_SIZE, page },
      });

      found.push(
        ...data.repositories
          .filter((repo) => repo.has_issues && !repo.archived)
          .filter((repo) => !needle || repo.full_name.toLowerCase().includes(needle))
      );
      if (data.repositories.length < PAGE_SIZE) break;
    }

    return found
      .slice(0, MAX_CONTAINERS)
      .map((repo) => ({ id: repo.full_name, name: repo.full_name, isPrivate: repo.private }));
  }

  async describeContainer(
    context: ProviderContext,
    containerId: string
  ): Promise<ExternalContainer> {
    const { owner, repo } = parseGithubRepo(containerId);
    const { data } = await this.request<GithubRepo>(context, {
      method: 'GET',
      path: `/repos/${owner}/${repo}`,
    });

    return { id: data.full_name, name: data.full_name, isPrivate: data.private };
  }

  async listFieldOptions(
    context: ProviderContext,
    containerId: string
  ): Promise<ExternalFieldOptions> {
    const { owner, repo } = parseGithubRepo(containerId);
    const { data } = await this.request<GithubLabel[]>(context, {
      method: 'GET',
      path: `/repos/${owner}/${repo}/labels`,
      params: { per_page: PAGE_SIZE },
    });

    return {
      labels: data.map((label) => ({ id: label.name, name: label.name })),
    };
  }

  async createIssue(
    context: ProviderContext,
    containerId: string,
    input: CreateIssueInput
  ): Promise<ExternalIssue> {
    const { owner, repo } = parseGithubRepo(containerId);
    const labels = [...new Set([...input.labels, ...(input.priority ? [input.priority] : [])])];

    const { data } = await this.request<GithubIssue>(context, {
      method: 'POST',
      path: `/repos/${owner}/${repo}/issues`,
      data: { title: input.title, body: input.body, labels },
    });

    return this.toExternalIssue(owner, repo, data);
  }

  async findIssueByMarker(
    context: ProviderContext,
    containerId: string,
    marker: string
  ): Promise<ExternalIssue | null> {
    const { owner, repo } = parseGithubRepo(containerId);
    const { data } = await this.request<{ items: GithubIssue[] }>(context, {
      method: 'GET',
      path: '/search/issues',
      params: { q: `"${marker}" repo:${owner}/${repo} is:issue in:body`, per_page: 5 },
    });

    const botUserId = context.settings.botUserId;
    if (!botUserId) return null;

    const found = data.items.find(
      (issue) => !issue.pull_request && String(issue.user?.id ?? '') === botUserId
    );
    return found ? this.toExternalIssue(owner, repo, found) : null;
  }

  async addComment(context: ProviderContext, issue: ExternalIssueRef, body: string): Promise<void> {
    const { owner, repo, number } = parseGithubIssueKey(issue.externalKey);
    await this.request(context, {
      method: 'POST',
      path: `/repos/${owner}/${repo}/issues/${number}/comments`,
      data: { body },
    });
  }

  async closeIssue(context: ProviderContext, issue: ExternalIssueRef): Promise<ExternalIssue> {
    const { owner, repo, number } = parseGithubIssueKey(issue.externalKey);
    const { data } = await this.request<GithubIssue>(context, {
      method: 'PATCH',
      path: `/repos/${owner}/${repo}/issues/${number}`,
      data: { state: 'closed', state_reason: 'completed' },
    });

    return this.toExternalIssue(owner, repo, data);
  }

  async getIssueState(context: ProviderContext, issue: ExternalIssueRef): Promise<ExternalIssue> {
    const { owner, repo, number } = parseGithubIssueKey(issue.externalKey);
    const { data } = await this.request<GithubIssue>(context, {
      method: 'GET',
      path: `/repos/${owner}/${repo}/issues/${number}`,
    });

    return this.toExternalIssue(owner, repo, data);
  }

  private toExternalIssue(owner: string, repo: string, issue: GithubIssue): ExternalIssue {
    return {
      externalId: String(issue.id),
      externalKey: `${owner}/${repo}#${issue.number}`,
      externalUrl: issue.html_url,
      state: issue.state === 'closed' ? 'closed' : 'open',
      assignee: issue.assignee?.login ?? null,
    };
  }

  private async request<T = unknown>(
    context: ProviderContext,
    config: Omit<SafeRequestConfig, 'url' | 'headers'> & { path: string }
  ) {
    const { path, ...rest } = config;
    const send = (token: string) =>
      safeRequest<T>({
        ...rest,
        url: `${getGithubApiUrl(context.baseUrl)}${path}`,
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${token}`,
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'Statter-Integrations',
        },
      });

    try {
      return await send(await this.githubApp.getInstallationToken(context));
    } catch (error) {
      if (getProviderStatus(error) !== 401) throw error;
      await this.githubApp.invalidateToken(context.connectionId ?? '');
      return send(await this.githubApp.getInstallationToken(context, true));
    }
  }
}

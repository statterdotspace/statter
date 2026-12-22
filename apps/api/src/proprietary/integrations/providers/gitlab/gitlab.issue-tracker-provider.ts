// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Injectable } from '@nestjs/common';
import { IntegrationAuthVariant, IntegrationProvider } from '@statter/database';
import {
  getProviderStatus,
  providerError,
  safeRequest,
  SafeRequestConfig,
} from '../../../../core/lib/safe-http';
import { getGitlabApiUrl, GITLAB_PROJECT_PATTERN } from '../../lib/gitlab-oauth';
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
import { GitlabAuthService } from './gitlab-auth.service';
import { GitlabWebhookParser } from './gitlab.webhook-parser';

const PAGE_SIZE = 100;
const MAX_CONTAINERS = 50;

interface GitlabUser {
  id: number;
  username: string;
}

interface GitlabProject {
  id: number;
  path_with_namespace: string;
  visibility?: string;
  archived?: boolean;
  issues_enabled?: boolean;
}

interface GitlabLabel {
  name: string;
}

interface GitlabIssue {
  id: number;
  iid: number;
  web_url: string;
  state: string;
  description?: string | null;
  author?: { id: number } | null;
  assignees?: { username: string }[];
  assignee?: { username: string } | null;
}

export const parseGitlabProject = (containerId: string): string => {
  if (!GITLAB_PROJECT_PATTERN.test(containerId)) {
    throw providerError('Not a GitLab project (expected group/project)', 422);
  }
  return containerId;
};

export const parseGitlabIssueKey = (externalKey: string): { project: string; iid: number } => {
  const match = /^(.+)#(\d+)$/.exec(externalKey);
  if (!match) throw providerError('Not a GitLab issue reference', 422);
  return { project: parseGitlabProject(match[1]), iid: Number(match[2]) };
};

const projectPath = (project: string): string => encodeURIComponent(project);

const assertInGroups = (context: ProviderContext, project: string): void => {
  const groups = context.settings.groups ?? [];
  const path = project.toLowerCase();
  if (groups.length > 0 && !groups.some((group) => path.startsWith(`${group.toLowerCase()}/`))) {
    throw providerError('This project is outside the groups the connection is limited to', 422);
  }
};

@Injectable()
export class GitlabIssueTrackerProvider implements IIssueTrackerProvider {
  readonly provider = IntegrationProvider.GITLAB;
  readonly displayName = 'GitLab';
  readonly authVariants = [IntegrationAuthVariant.OAUTH_APP];

  constructor(
    readonly webhook: GitlabWebhookParser,
    private readonly gitlabAuth: GitlabAuthService
  ) {}

  async testConnection(context: ProviderContext): Promise<ConnectionIdentity> {
    const { data } = await this.request<GitlabUser>(context, { method: 'GET', path: '/user' });
    return { accountName: data.username, botUserId: String(data.id) };
  }

  async listContainers(context: ProviderContext, query?: string): Promise<ExternalContainer[]> {
    const groups = context.settings.groups ?? [];
    const params = {
      min_access_level: 20,
      archived: 'false',
      with_issues_enabled: 'true',
      order_by: 'last_activity_at',
      per_page: MAX_CONTAINERS,
      ...(query?.trim() ? { search: query.trim() } : {}),
    };

    const pages =
      groups.length === 0
        ? [
            await this.request<GitlabProject[]>(context, {
              method: 'GET',
              path: '/projects',
              params: { ...params, membership: 'true' },
            }),
          ]
        : await Promise.all(
            groups.map((group) =>
              this.request<GitlabProject[]>(context, {
                method: 'GET',
                path: `/groups/${projectPath(group)}/projects`,
                params: { ...params, include_subgroups: 'true', simple: 'false' },
              })
            )
          );

    const unique = new Map<string, GitlabProject>();
    for (const project of pages.flatMap((page) => page.data)) {
      unique.set(project.path_with_namespace, project);
    }

    return [...unique.values()]
      .filter((project) => project.issues_enabled !== false && !project.archived)
      .slice(0, MAX_CONTAINERS)
      .map((project) => ({
        id: project.path_with_namespace,
        name: project.path_with_namespace,
        isPrivate: project.visibility !== 'public',
      }));
  }

  async describeContainer(
    context: ProviderContext,
    containerId: string
  ): Promise<ExternalContainer> {
    const project = parseGitlabProject(containerId);
    const { data } = await this.request<GitlabProject>(context, {
      method: 'GET',
      path: `/projects/${projectPath(project)}`,
    });
    assertInGroups(context, data.path_with_namespace);

    return {
      id: data.path_with_namespace,
      name: data.path_with_namespace,
      isPrivate: data.visibility !== 'public',
    };
  }

  async listFieldOptions(
    context: ProviderContext,
    containerId: string
  ): Promise<ExternalFieldOptions> {
    const project = parseGitlabProject(containerId);
    const { data } = await this.request<GitlabLabel[]>(context, {
      method: 'GET',
      path: `/projects/${projectPath(project)}/labels`,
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
    const project = parseGitlabProject(containerId);
    assertInGroups(context, project);
    const labels = [...new Set([...input.labels, ...(input.priority ? [input.priority] : [])])];

    const { data } = await this.request<GitlabIssue>(context, {
      method: 'POST',
      path: `/projects/${projectPath(project)}/issues`,
      data: { title: input.title, description: input.body, labels: labels.join(',') },
    });

    return this.toExternalIssue(project, data);
  }

  async findIssueByMarker(
    context: ProviderContext,
    containerId: string,
    marker: string
  ): Promise<ExternalIssue | null> {
    const botUserId = context.settings.botUserId;
    if (!botUserId) return null;

    const project = parseGitlabProject(containerId);
    assertInGroups(context, project);
    const { data } = await this.request<GitlabIssue[]>(context, {
      method: 'GET',
      path: `/projects/${projectPath(project)}/issues`,
      params: { search: marker, in: 'description', state: 'all', per_page: 20 },
    });

    const found = data.find(
      (issue) =>
        String(issue.author?.id ?? '') === botUserId && Boolean(issue.description?.includes(marker))
    );
    return found ? this.toExternalIssue(project, found) : null;
  }

  async addComment(context: ProviderContext, issue: ExternalIssueRef, body: string): Promise<void> {
    const { project, iid } = parseGitlabIssueKey(issue.externalKey);
    assertInGroups(context, project);
    await this.request(context, {
      method: 'POST',
      path: `/projects/${projectPath(project)}/issues/${iid}/notes`,
      data: { body },
    });
  }

  async closeIssue(context: ProviderContext, issue: ExternalIssueRef): Promise<ExternalIssue> {
    const { project, iid } = parseGitlabIssueKey(issue.externalKey);
    assertInGroups(context, project);
    const { data } = await this.request<GitlabIssue>(context, {
      method: 'PUT',
      path: `/projects/${projectPath(project)}/issues/${iid}`,
      data: { state_event: 'close' },
    });

    return this.toExternalIssue(project, data);
  }

  async getIssueState(context: ProviderContext, issue: ExternalIssueRef): Promise<ExternalIssue> {
    const { project, iid } = parseGitlabIssueKey(issue.externalKey);
    assertInGroups(context, project);
    const { data } = await this.request<GitlabIssue>(context, {
      method: 'GET',
      path: `/projects/${projectPath(project)}/issues/${iid}`,
    });

    return this.toExternalIssue(project, data);
  }

  async registerWebhook(
    context: ProviderContext,
    containerId: string,
    url: string,
    secret: string
  ): Promise<string | null> {
    const project = parseGitlabProject(containerId);
    assertInGroups(context, project);
    const { data } = await this.request<{ id: number }>(context, {
      method: 'POST',
      path: `/projects/${projectPath(project)}/hooks`,
      data: this.hookBody(url, secret),
    });

    return typeof data.id === 'number' ? String(data.id) : null;
  }

  async updateWebhook(
    context: ProviderContext,
    containerId: string,
    hookId: string,
    url: string,
    secret: string
  ): Promise<void> {
    const project = parseGitlabProject(containerId);
    await this.request(context, {
      method: 'PUT',
      path: `/projects/${projectPath(project)}/hooks/${this.hookId(hookId)}`,
      data: this.hookBody(url, secret),
    });
  }

  async removeWebhook(
    context: ProviderContext,
    containerId: string,
    hookId: string
  ): Promise<void> {
    const project = parseGitlabProject(containerId);
    await this.request(context, {
      method: 'DELETE',
      path: `/projects/${projectPath(project)}/hooks/${this.hookId(hookId)}`,
    });
  }

  private hookBody(url: string, secret: string) {
    return {
      url,
      token: secret,
      issues_events: true,
      push_events: false,
      enable_ssl_verification: true,
    };
  }

  private hookId(value: string): string {
    if (!/^\d{1,20}$/.test(value)) throw providerError('Invalid webhook id', 422);
    return value;
  }

  private toExternalIssue(project: string, issue: GitlabIssue): ExternalIssue {
    return {
      externalId: String(issue.id),
      externalKey: `${project}#${issue.iid}`,
      externalUrl: issue.web_url,
      state: issue.state === 'closed' ? 'closed' : 'open',
      assignee: issue.assignees?.[0]?.username ?? issue.assignee?.username ?? null,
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
        url: `${getGitlabApiUrl(context.baseUrl)}${path}`,
        headers: {
          Accept: 'application/json',
          'User-Agent': 'Statter-Integrations',
          Authorization: `Bearer ${token}`,
        },
      });

    const token = await this.gitlabAuth.getAccessToken(context);
    try {
      return await send(token);
    } catch (error) {
      if (getProviderStatus(error) !== 401) throw error;
      return send(await this.gitlabAuth.getAccessToken(context, token));
    }
  }
}

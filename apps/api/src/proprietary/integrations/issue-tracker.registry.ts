// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Injectable } from '@nestjs/common';
import { IntegrationProvider } from '@statter/database';
import { IIssueTrackerProvider } from './providers/issue-tracker-provider.interface';
import { GithubIssueTrackerProvider } from './providers/github/github.issue-tracker-provider';
import { GitlabIssueTrackerProvider } from './providers/gitlab/gitlab.issue-tracker-provider';

@Injectable()
export class IssueTrackerRegistry {
  private readonly providers: Map<IntegrationProvider, IIssueTrackerProvider>;

  constructor(
    githubProvider: GithubIssueTrackerProvider,
    gitlabProvider: GitlabIssueTrackerProvider
  ) {
    this.providers = new Map<IntegrationProvider, IIssueTrackerProvider>([
      [IntegrationProvider.GITHUB, githubProvider],
      [IntegrationProvider.GITLAB, gitlabProvider],
    ]);
  }

  get(provider: IntegrationProvider): IIssueTrackerProvider | null {
    return this.providers.get(provider) ?? null;
  }

  getAvailableProviders(): IntegrationProvider[] {
    return [...this.providers.keys()];
  }
}

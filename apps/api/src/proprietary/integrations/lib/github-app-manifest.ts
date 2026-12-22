// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { randomBytes } from 'crypto';
import { removeTrailingSlashes } from '@statter/utils';

const MAX_APP_NAME_LENGTH = 34;

export interface GithubAppManifestInput {
  workspaceSlug: string;
  frontendUrl: string;
  webhookUrl: string;
  redirectUrl: string;
  setupUrl: string;
}

export const buildGithubAppName = (workspaceSlug: string): string => {
  const suffix = randomBytes(2).toString('hex');
  const fixed = `Statter () ${suffix}`.length;
  return `Statter (${workspaceSlug.slice(0, MAX_APP_NAME_LENGTH - fixed)}) ${suffix}`;
};

export const buildGithubAppManifest = (input: GithubAppManifestInput): Record<string, unknown> => ({
  name: buildGithubAppName(input.workspaceSlug),
  url: input.frontendUrl,
  hook_attributes: { url: input.webhookUrl, active: true },
  redirect_url: input.redirectUrl,
  setup_url: input.setupUrl,
  setup_on_update: true,
  public: false,
  default_permissions: { issues: 'write', metadata: 'read' },
  default_events: ['issues'],
});

export const buildGithubAppEntryUrl = (
  githubUrl: string,
  org: string | null,
  state: string
): string => {
  const base = removeTrailingSlashes(githubUrl);
  const path = org
    ? `organizations/${encodeURIComponent(org)}/settings/apps/new`
    : 'settings/apps/new';
  return `${base}/${path}?state=${encodeURIComponent(state)}`;
};

export const buildGithubAppInstallUrl = (githubUrl: string, slug: string, state: string): string =>
  `${removeTrailingSlashes(githubUrl)}/apps/${encodeURIComponent(slug)}/installations/new?state=${encodeURIComponent(state)}`;

export const GITHUB_ORG_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
export const GITHUB_APP_SLUG_PATTERN = /^[A-Za-z0-9][A-Za-z0-9-]{0,98}$/;
export const GITHUB_MANIFEST_CODE_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;
export const GITHUB_INSTALLATION_ID_PATTERN = /^\d{1,20}$/;

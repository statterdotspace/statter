// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { removeTrailingSlashes } from '@statter/utils';

const GITHUB_API_URL = 'https://api.github.com';
export const GITHUB_WEB_URL = 'https://github.com';

export const getGithubApiUrl = (baseUrl: string | null): string => {
  if (!baseUrl) return GITHUB_API_URL;

  const host = new URL(baseUrl).hostname.toLowerCase();
  if (host === 'github.com' || host === 'api.github.com') return GITHUB_API_URL;

  return `${removeTrailingSlashes(baseUrl)}/api/v3`;
};

export const getGithubWebUrl = (baseUrl: string | null): string =>
  removeTrailingSlashes(baseUrl ?? GITHUB_WEB_URL);

// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { removeTrailingSlashes } from '@statter/utils';
import type { IntegrationProvider } from '../model/types';

const GITHUB_URL = 'https://github.com';
const GITLAB_URL = 'https://gitlab.com';

export const buildExternalIssueUrl = (
  provider: IntegrationProvider,
  baseUrl: string | null,
  externalRef: string | null
): string | null => {
  if (!externalRef) return null;

  if (provider === 'github') {
    const match = /^([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)#(\d+)$/.exec(externalRef);
    if (!match) return null;
    return `${removeTrailingSlashes(baseUrl ?? GITHUB_URL)}/${match[1]}/issues/${match[2]}`;
  }

  if (provider === 'gitlab') {
    const match = /^([A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)+)#(\d+)$/.exec(externalRef);
    if (!match) return null;
    return `${removeTrailingSlashes(baseUrl ?? GITLAB_URL)}/${match[1]}/-/issues/${match[2]}`;
  }

  return null;
};

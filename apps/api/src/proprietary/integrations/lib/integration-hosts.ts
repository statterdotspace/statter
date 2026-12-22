// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { IntegrationProvider } from '@statter/database';
import { removeTrailingSlashes } from '@statter/utils';

export const isCloudBaseUrl = (provider: IntegrationProvider, baseUrl: string | null): boolean => {
  if (!baseUrl) {
    return provider === IntegrationProvider.GITHUB || provider === IntegrationProvider.GITLAB;
  }

  let host: string;
  try {
    host = new URL(baseUrl).hostname.toLowerCase();
  } catch {
    return false;
  }

  switch (provider) {
    case IntegrationProvider.GITHUB:
      return host === 'github.com' || host === 'api.github.com';
    case IntegrationProvider.GITLAB:
      return host === 'gitlab.com';
    default:
      return false;
  }
};

export const normalizeBaseUrl = (value: string): string => {
  const url = new URL(value);
  return `${url.origin}${removeTrailingSlashes(url.pathname)}`;
};

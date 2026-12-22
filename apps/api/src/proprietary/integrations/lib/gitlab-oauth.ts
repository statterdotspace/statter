// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { createHash, randomBytes } from 'crypto';
import { isIP } from 'net';
import { removeTrailingSlashes } from '@statter/utils';
import { isBlockedAddress } from '../../../core/lib/safe-http';

export const GITLAB_OAUTH_SCOPE = 'api read_user';
export const GITLAB_WEB_URL = 'https://gitlab.com';

export const GITLAB_GROUP_PATTERN =
  /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,254}(?:\/[A-Za-z0-9_][A-Za-z0-9_.-]{0,254}){0,19}$/;
export const GITLAB_PROJECT_PATTERN =
  /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,254}(?:\/[A-Za-z0-9_][A-Za-z0-9_.-]{0,254}){1,19}$/;
export const GITLAB_APPLICATION_ID_PATTERN = /^[A-Za-z0-9_-]{8,255}$/;
export const GITLAB_OAUTH_CODE_PATTERN = /^[A-Za-z0-9_-]{8,256}$/;

export interface Pkce {
  verifier: string;
  challenge: string;
}

export const createPkce = (): Pkce => {
  const verifier = randomBytes(32).toString('base64url');
  return { verifier, challenge: createHash('sha256').update(verifier).digest('base64url') };
};

export const getGitlabWebUrl = (baseUrl: string | null): string =>
  removeTrailingSlashes(baseUrl ?? GITLAB_WEB_URL);

export const getGitlabApiUrl = (baseUrl: string | null): string =>
  `${getGitlabWebUrl(baseUrl)}/api/v4`;

export const buildGitlabAuthorizeUrl = (params: {
  baseUrl: string | null;
  clientId: string;
  redirectUri: string;
  state: string;
  challenge: string;
}): string => {
  const query = new URLSearchParams({
    client_id: params.clientId,
    redirect_uri: params.redirectUri,
    response_type: 'code',
    state: params.state,
    scope: GITLAB_OAUTH_SCOPE,
    code_challenge: params.challenge,
    code_challenge_method: 'S256',
  });
  return `${getGitlabWebUrl(params.baseUrl)}/oauth/authorize?${query.toString()}`;
};

const LOCAL_HOST_SUFFIXES = ['.local', '.localhost', '.internal', '.lan'];

export const isPublicWebhookUrl = (url: string): boolean => {
  let host: string;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return false;
    host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  } catch {
    return false;
  }
  if (host === 'localhost' || LOCAL_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))) {
    return false;
  }
  return !(isIP(host) && isBlockedAddress(host));
};

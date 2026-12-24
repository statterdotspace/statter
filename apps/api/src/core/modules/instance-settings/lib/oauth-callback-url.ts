import type { OAuthProviderName } from '../instance-settings.types';

/** The stored redirect URI, or the API's own callback route under the public frontend origin. */
export const oauthCallbackUrl = (
  provider: OAuthProviderName,
  redirectUri: string,
  frontendUrl: string
): string => redirectUri || new URL(`/api/auth/${provider}/callback`, frontendUrl).toString();

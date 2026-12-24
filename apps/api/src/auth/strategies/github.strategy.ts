import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-oauth2';
import { getOAuthProfile, strategyConfig } from './oauth.utils';
import type { OAuthProviderConfig } from '@statter/config';
import type { OAuthProfile } from '../types/oauth.types';

/** Registers itself with passport under its name; `OAuthStrategyRegistry` builds it when the provider is enabled. */
export class GithubOAuthStrategy extends PassportStrategy(Strategy, 'github') {
  constructor(settings: OAuthProviderConfig) {
    const { options } = strategyConfig('github', settings);

    super(options);
  }

  async validate(accessToken: string): Promise<OAuthProfile> {
    return getOAuthProfile('github', accessToken);
  }
}

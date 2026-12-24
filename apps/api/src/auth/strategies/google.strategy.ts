import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-oauth2';
import { getOAuthProfile, strategyConfig } from './oauth.utils';
import type { OAuthProviderConfig } from '@statter/config';
import type { OAuthProfile } from '../types/oauth.types';

/** Registers itself with passport under its name; `OAuthStrategyRegistry` builds it when the provider is enabled. */
export class GoogleOAuthStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(settings: OAuthProviderConfig) {
    const { options } = strategyConfig('google', settings);

    super(options);
  }

  async validate(accessToken: string): Promise<OAuthProfile> {
    return getOAuthProfile('google', accessToken);
  }
}

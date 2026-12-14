import type { Provider, Type } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { OAuthProvider } from '../types/oauth.types';

// passport-oauth2 throws on an empty `clientID`, so an unconfigured provider must never be constructed.
export const oauthStrategyProvider = (
  strategy: Type<unknown> & (new (configService: ConfigService) => unknown),
  provider: OAuthProvider
): Provider => ({
  provide: strategy,
  inject: [ConfigService],
  useFactory: (configService: ConfigService) =>
    configService.get<string>(`oauth.${provider}.clientId`) ? new strategy(configService) : null,
});

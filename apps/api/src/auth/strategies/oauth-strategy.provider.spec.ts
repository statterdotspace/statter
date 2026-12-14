import { ConfigService } from '@nestjs/config';
import { NotFoundException } from '@nestjs/common';
import { GithubAuthGuard } from '../guards/github-auth.guard';
import { GoogleAuthGuard } from '../guards/google-auth';
import { GithubOAuthStrategy } from './github.strategy';
import { GoogleOAuthStrategy } from './google.strategy';
import { oauthStrategyProvider } from './oauth-strategy.provider';

const configWith = (values: Record<string, unknown>) =>
  ({ get: (key: string) => values[key] }) as unknown as ConfigService;

const factoryOf = (provider: ReturnType<typeof oauthStrategyProvider>) =>
  (provider as { useFactory: (config: ConfigService) => unknown }).useFactory;

describe('oauthStrategyProvider', () => {
  it('does not construct a strategy (which would throw) without a client id', () => {
    const create = factoryOf(oauthStrategyProvider(GoogleOAuthStrategy, 'google'));
    expect(create(configWith({}))).toBeNull();
    expect(create(configWith({ 'oauth.google': { clientId: '', clientSecret: '' } }))).toBeNull();
  });

  it('constructs the strategy when the provider is configured', () => {
    const create = factoryOf(oauthStrategyProvider(GithubOAuthStrategy, 'github'));
    const strategy = create(
      configWith({
        'oauth.github.clientId': 'id',
        'oauth.github': {
          issuer: 'https://github.com',
          clientId: 'id',
          clientSecret: 'secret',
          redirectUri: 'http://localhost:4000/api/auth/github/callback',
          scope: 'read:user',
        },
      })
    );
    expect(strategy).toBeInstanceOf(GithubOAuthStrategy);
  });
});

describe('OAuth guards', () => {
  const context = {} as never;

  it('answer 404 when the provider is not configured', () => {
    expect(() => new GoogleAuthGuard(configWith({})).canActivate(context)).toThrow(
      NotFoundException
    );
    expect(() => new GithubAuthGuard(configWith({})).canActivate(context)).toThrow(
      NotFoundException
    );
  });
});

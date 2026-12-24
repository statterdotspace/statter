import { NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import passport from 'passport';
import { fakeSettingsProvider } from '../../core/modules/instance-settings/testing/fake-settings';
import { GithubAuthGuard } from '../guards/github-auth.guard';
import { GoogleAuthGuard } from '../guards/google-auth';
import { GithubOAuthStrategy } from './github.strategy';
import { GoogleOAuthStrategy } from './google.strategy';
import { OAuthStrategyRegistry } from './oauth-strategy.registry';

const config = {
  get: (key: string) =>
    ({
      'oauth.google': { issuer: 'https://accounts.google.com', scope: 'openid email profile' },
      'oauth.github': { issuer: 'https://github.com', scope: 'read:user user:email' },
    })[key],
  getOrThrow: () => 'https://statter.example.com',
} as unknown as ConfigService;

const enabled = { enabled: true, clientId: 'id', clientSecret: 'secret' };
const registered = (name: string) =>
  (passport as unknown as { _strategy: (name: string) => unknown })._strategy(name);

const build = (values: Parameters<typeof fakeSettingsProvider>[0] = {}) => {
  const settings = fakeSettingsProvider(values);
  const registry = new OAuthStrategyRegistry(settings.provider, config);
  jest.spyOn(registry['logger'], 'log').mockImplementation(() => undefined);
  jest.spyOn(registry['logger'], 'error').mockImplementation(() => undefined);
  return { registry, settings };
};

describe('OAuthStrategyRegistry', () => {
  afterEach(() => {
    passport.unuse('google');
    passport.unuse('github');
  });

  it('registers only the enabled, complete providers at start', () => {
    const { registry } = build({ oauth: { google: enabled } });
    registry.onApplicationBootstrap();
    expect(registered('google')).toBeInstanceOf(GoogleOAuthStrategy);
    expect(registered('github')).toBeUndefined();
    expect(registry.isActive('google')).toBe(true);
    expect(registry.isActive('github')).toBe(false);
  });

  it('does not construct a provider without a secret (passport would throw)', () => {
    const { registry } = build({ oauth: { github: { enabled: true, clientId: 'id' } } });
    registry.sync();
    expect(registered('github')).toBeUndefined();
    expect(registry.isActive('github')).toBe(false);
  });

  it('enables a provider on a settings change, without a restart', () => {
    const { registry, settings } = build();
    registry.onApplicationBootstrap();
    expect(registered('github')).toBeUndefined();

    settings.set({ oauth: { github: enabled } });
    registry.onSettingsChanged();
    expect(registered('github')).toBeInstanceOf(GithubOAuthStrategy);
  });

  it('removes the strategy when the provider is disabled', () => {
    const { registry, settings } = build({ oauth: { google: enabled } });
    registry.sync();
    settings.set({ oauth: { google: { ...enabled, enabled: false } } });
    registry.onSettingsChanged();
    expect(registered('google')).toBeUndefined();
    expect(registry.isActive('google')).toBe(false);
  });

  it('replaces the strategy when the credentials rotate, and not otherwise', () => {
    const { registry, settings } = build({ oauth: { google: enabled } });
    registry.sync();
    const first = registered('google');
    registry.sync();
    expect(registered('google')).toBe(first);

    settings.set({ oauth: { google: { ...enabled, clientSecret: 'rotated' } } });
    registry.sync();
    expect(registered('google')).not.toBe(first);
  });

  it('builds the callback URL from the frontend origin when none is stored', () => {
    const { registry } = build({ oauth: { google: enabled } });
    registry.sync();
    const strategy = registered('google') as { _oauth2: { _clientId: string }; _callbackURL: string };
    expect(strategy._callbackURL).toBe('https://statter.example.com/api/auth/google/callback');
  });

  it('prefers a stored redirect URI', () => {
    const { registry } = build({
      oauth: { google: { ...enabled, redirectUri: 'https://auth.example.com/cb' } },
    });
    registry.sync();
    expect((registered('google') as { _callbackURL: string })._callbackURL).toBe(
      'https://auth.example.com/cb'
    );
  });
});

describe('OAuth guards', () => {
  const context = {} as never;

  afterEach(() => {
    passport.unuse('google');
    passport.unuse('github');
  });

  it('answer 404 when the provider is not enabled', () => {
    const { registry } = build();
    expect(() => new GoogleAuthGuard(registry).canActivate(context)).toThrow(NotFoundException);
    expect(() => new GithubAuthGuard(registry).canActivate(context)).toThrow(NotFoundException);
  });

  it('pick up a provider enabled after start-up (registry synced by the guard)', () => {
    const { registry, settings } = build();
    const parent = jest
      .spyOn(Object.getPrototypeOf(GoogleAuthGuard.prototype), 'canActivate')
      .mockReturnValue(true);
    settings.set({ oauth: { google: enabled } });

    expect(new GoogleAuthGuard(registry).canActivate(context)).toBe(true);
    expect(registered('google')).toBeInstanceOf(GoogleOAuthStrategy);
    parent.mockRestore();
  });
});

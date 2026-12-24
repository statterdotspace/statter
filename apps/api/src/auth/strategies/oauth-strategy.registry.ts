import { createHash } from 'crypto';
import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnEvent } from '@nestjs/event-emitter';
import passport from 'passport';
import type { OAuthProviderConfig } from '@statter/config';
import { INSTANCE_SETTINGS_CHANGED_EVENT } from '../../core/modules/instance-settings/events/instance-settings-changed.event';
import { InstanceSettingsProvider } from '../../core/modules/instance-settings/instance-settings.provider';
import type { OAuthProviderName } from '../../core/modules/instance-settings/instance-settings.types';
import { oauthCallbackUrl } from '../../core/modules/instance-settings/lib/oauth-callback-url';
import { GithubOAuthStrategy } from './github.strategy';
import { GoogleOAuthStrategy } from './google.strategy';

const STRATEGIES: Record<OAuthProviderName, new (settings: OAuthProviderConfig) => unknown> = {
  google: GoogleOAuthStrategy,
  github: GithubOAuthStrategy,
};

/**
 * Keeps passport's strategies in line with the instance settings. `AuthGuard` looks a strategy up
 * by name on every request, so (re)registering or removing one takes effect without a restart.
 * `sync` is idempotent and cheap; the guards call it too, so the registry is right even if the
 * change event fired before this listener existed (module start order is not guaranteed).
 */
@Injectable()
export class OAuthStrategyRegistry implements OnApplicationBootstrap {
  private readonly logger = new Logger(OAuthStrategyRegistry.name);
  /** Per provider: fingerprint of what is registered, `''` when nothing is. */
  private readonly applied = new Map<OAuthProviderName, string>();

  constructor(
    private readonly settings: InstanceSettingsProvider,
    private readonly configService: ConfigService
  ) {}

  onApplicationBootstrap(): void {
    this.sync();
  }

  @OnEvent(INSTANCE_SETTINGS_CHANGED_EVENT)
  onSettingsChanged(): void {
    this.sync();
  }

  /** A strategy is registered for the provider (enabled and complete). */
  isActive(provider: OAuthProviderName): boolean {
    return !!this.applied.get(provider);
  }

  sync(): void {
    for (const provider of Object.keys(STRATEGIES) as OAuthProviderName[]) {
      this.syncProvider(provider);
    }
  }

  private syncProvider(provider: OAuthProviderName): void {
    const stored = this.settings.snapshot().oauth[provider];
    // passport-oauth2 throws on an empty client id, so an incomplete provider is never constructed.
    const usable = stored.enabled && !!stored.clientId && !!stored.clientSecret;
    const config = usable ? this.toConfig(provider) : null;
    const fingerprint = config ? this.fingerprint(config) : '';
    if (this.applied.get(provider) === fingerprint) return;

    try {
      if (config) {
        new STRATEGIES[provider](config);
      } else {
        passport.unuse(provider);
      }
      this.applied.set(provider, fingerprint);
      this.logger.log(`OAuth ${provider}: ${config ? 'enabled' : 'disabled'}`);
    } catch (error) {
      // Not recorded as applied, so the next sync retries; never log the config.
      this.logger.error(`OAuth ${provider}: failed to apply (${(error as Error).name})`);
    }
  }

  /** Issuer and scope stay deployment constants; the rest comes from the settings. */
  private toConfig(provider: OAuthProviderName): OAuthProviderConfig {
    const stored = this.settings.snapshot().oauth[provider];
    const fixed = this.configService.get<OAuthProviderConfig>(`oauth.${provider}`);

    return {
      issuer: fixed?.issuer ?? '',
      scope: fixed?.scope ?? '',
      clientId: stored.clientId,
      clientSecret: stored.clientSecret,
      redirectUri: oauthCallbackUrl(
        provider,
        stored.redirectUri,
        this.configService.getOrThrow<string>('app.frontendUrl')
      ),
    };
  }

  private fingerprint(config: OAuthProviderConfig): string {
    return createHash('sha256').update(JSON.stringify(config)).digest('hex');
  }
}

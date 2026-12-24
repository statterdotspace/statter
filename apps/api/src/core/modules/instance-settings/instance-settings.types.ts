import type { MailDriver } from '@statter/config';

/** `unreadable`: a sealed value exists but no keyring key opens it; consumers treat it as unset. */
export type SecretState = 'set' | 'unset' | 'unreadable';

export type OAuthProviderName = 'google' | 'github';

export interface MailSettings {
  readonly driver: MailDriver;
  readonly fromEmail: string;
  readonly resendApiKey: string;
  readonly smtp: {
    readonly host: string;
    readonly port: number;
    readonly secure: boolean;
    readonly requireTls: boolean;
    readonly user: string;
    readonly password: string;
  };
  readonly secretState: {
    readonly resendApiKey: SecretState;
    readonly smtpPassword: SecretState;
  };
  /** Same shape without the secrets, so `JSON.stringify` and loggers cannot leak them. */
  toJSON(): unknown;
}

export interface OAuthProviderSettings {
  readonly enabled: boolean;
  readonly clientId: string;
  readonly clientSecret: string;
  readonly redirectUri: string;
  readonly secretState: { readonly clientSecret: SecretState };
  toJSON(): unknown;
}

export interface InstanceSettingsSnapshot {
  /** Where the values came from: the `.env` (cloud), built-in defaults (self-hosted until the row is loaded) or the `instance_settings` row. */
  readonly source: 'env' | 'default' | 'database';
  readonly registrationOpen: boolean;
  readonly mail: MailSettings;
  readonly oauth: Readonly<Record<OAuthProviderName, OAuthProviderSettings>>;
}

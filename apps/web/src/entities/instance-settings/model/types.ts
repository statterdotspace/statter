import type { SecretStoredState } from '@/shared/ui/secret-input';

export type MailDriver = 'resend' | 'smtp' | 'log';
export type OAuthProviderId = 'google' | 'github';
export type MailTestStatus = 'sent' | 'failed' | 'skipped';

export interface MailSettings {
  driver: MailDriver;
  fromEmail: string;
  configured: boolean;
  smtp: {
    host: string;
    port: number;
    secure: boolean;
    requireTls: boolean;
    user: string;
  };
  secretState: {
    smtpPassword: SecretStoredState;
    resendApiKey: SecretStoredState;
  };
}

export interface OAuthProviderSettings {
  enabled: boolean;
  clientId: string;
  redirectUri: string | null;
  /** Register this URL in the provider's console. */
  callbackUrl: string;
  secretState: { clientSecret: SecretStoredState };
}

/** `GET /instance/settings`. Secrets are write-only: only their state comes back. */
export interface InstanceSettings {
  registrationOpen: boolean;
  mail: MailSettings;
  oauth: Record<OAuthProviderId, OAuthProviderSettings>;
  updatedAt: string | null;
}

export interface UpdateMailPayload {
  driver?: MailDriver;
  fromEmail?: string;
  smtp?: {
    host?: string;
    port?: number;
    secure?: boolean;
    requireTls?: boolean;
    user?: string | null;
    password?: string | null;
  };
  resendApiKey?: string | null;
  currentPassword?: string;
  force?: boolean;
}

export interface UpdateMailResponse {
  settings: InstanceSettings;
  test: { status: MailTestStatus; code: string | null };
}

export interface UpdateOAuthProviderPayload {
  enabled?: boolean;
  clientId?: string;
  clientSecret?: string | null;
  redirectUri?: string | null;
  currentPassword?: string;
}

export interface UpdateRegistrationPayload {
  registrationOpen: boolean;
}

export const MAIL_DRIVER_LABELS: Record<MailDriver, string> = {
  resend: 'Resend',
  smtp: 'SMTP',
  log: 'Log only',
};

export const OAUTH_PROVIDER_LABELS: Record<OAuthProviderId, string> = {
  google: 'Google',
  github: 'GitHub',
};

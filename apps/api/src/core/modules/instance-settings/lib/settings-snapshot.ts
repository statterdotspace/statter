import { createHash } from 'crypto';
import { MAIL_DRIVERS, type MailDriver } from '@statter/config';
import type { InstanceSettingsOrm } from '@statter/database';
import type { SecretKeyring } from '@statter/utils';
import type {
  InstanceSettingsSnapshot,
  MailSettings,
  OAuthProviderName,
  OAuthProviderSettings,
  SecretState,
} from '../instance-settings.types';
import { openSetting } from './settings-secrets';

export interface MailValues {
  driver: MailDriver;
  fromEmail: string;
  resendApiKey: string;
  smtp: {
    host: string;
    port: number;
    secure: boolean;
    requireTls: boolean;
    user: string;
    password: string;
  };
  secretState?: { resendApiKey: SecretState; smtpPassword: SecretState };
}

export interface OAuthValues {
  enabled: boolean;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  secretState?: SecretState;
}

export interface SnapshotValues {
  source: InstanceSettingsSnapshot['source'];
  registrationOpen: boolean;
  mail: MailValues;
  oauth: Record<OAuthProviderName, OAuthValues>;
}

const stateOf = (value: string): SecretState => (value ? 'set' : 'unset');

export const buildMail = (values: MailValues): MailSettings => {
  const secretState = Object.freeze({
    resendApiKey: values.secretState?.resendApiKey ?? stateOf(values.resendApiKey),
    smtpPassword: values.secretState?.smtpPassword ?? stateOf(values.smtp.password),
  });
  const smtp = Object.freeze({ ...values.smtp });
  const redacted = {
    driver: values.driver,
    fromEmail: values.fromEmail,
    smtp: {
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      requireTls: smtp.requireTls,
      user: smtp.user,
    },
    secretState,
  };

  return Object.freeze({
    driver: values.driver,
    fromEmail: values.fromEmail,
    resendApiKey: values.resendApiKey,
    smtp,
    secretState,
    toJSON: () => redacted,
  });
};

const buildOAuth = (values: OAuthValues): OAuthProviderSettings => {
  const secretState = Object.freeze({
    clientSecret: values.secretState ?? stateOf(values.clientSecret),
  });
  const redacted = {
    enabled: values.enabled,
    clientId: values.clientId,
    redirectUri: values.redirectUri,
    secretState,
  };

  return Object.freeze({
    enabled: values.enabled,
    clientId: values.clientId,
    clientSecret: values.clientSecret,
    redirectUri: values.redirectUri,
    secretState,
    toJSON: () => redacted,
  });
};

export const buildSnapshot = (values: SnapshotValues): InstanceSettingsSnapshot => {
  const oauth = Object.freeze({
    google: buildOAuth(values.oauth.google),
    github: buildOAuth(values.oauth.github),
  });

  return Object.freeze({
    source: values.source,
    registrationOpen: values.registrationOpen,
    mail: buildMail(values.mail),
    oauth,
  });
};

/** Safe values for a self-hosted instance until its row is loaded: mail off, sign-up closed, no OAuth. */
export const defaultSettings = (): InstanceSettingsSnapshot =>
  buildSnapshot({
    source: 'default',
    registrationOpen: false,
    mail: {
      driver: 'log',
      fromEmail: '',
      resendApiKey: '',
      smtp: { host: '', port: 587, secure: false, requireTls: true, user: '', password: '' },
    },
    oauth: {
      google: { enabled: false, clientId: '', clientSecret: '', redirectUri: '' },
      github: { enabled: false, clientId: '', clientSecret: '', redirectUri: '' },
    },
  });

const toMailDriver = (value: string): MailDriver =>
  (MAIL_DRIVERS as readonly string[]).includes(value) ? (value as MailDriver) : 'log';

/** Database row → snapshot. Secrets that cannot be opened come out empty with state `unreadable`. */
export const snapshotFromRow = (
  row: InstanceSettingsOrm,
  keyring: SecretKeyring
): InstanceSettingsSnapshot => {
  const resend = openSetting(row.mailResendApiKeyEnc, keyring);
  const smtpPassword = openSetting(row.mailSmtpPasswordEnc, keyring);
  const google = openSetting(row.oauthGoogleClientSecretEnc, keyring);
  const github = openSetting(row.oauthGithubClientSecretEnc, keyring);

  return buildSnapshot({
    source: 'database',
    registrationOpen: row.registrationOpen,
    mail: {
      driver: toMailDriver(row.mailDriver),
      fromEmail: row.mailFromEmail ?? '',
      resendApiKey: resend.value,
      smtp: {
        host: row.mailSmtpHost ?? '',
        port: row.mailSmtpPort,
        secure: row.mailSmtpSecure,
        requireTls: row.mailSmtpRequireTls,
        user: row.mailSmtpUser ?? '',
        password: smtpPassword.value,
      },
      secretState: { resendApiKey: resend.state, smtpPassword: smtpPassword.state },
    },
    oauth: {
      google: {
        enabled: row.oauthGoogleEnabled,
        clientId: row.oauthGoogleClientId ?? '',
        clientSecret: google.value,
        redirectUri: row.oauthGoogleRedirectUri ?? '',
        secretState: google.state,
      },
      github: {
        enabled: row.oauthGithubEnabled,
        clientId: row.oauthGithubClientId ?? '',
        clientSecret: github.value,
        redirectUri: row.oauthGithubRedirectUri ?? '',
        secretState: github.state,
      },
    },
  });
};

/** Names of the secrets whose sealed value exists but cannot be opened. */
export const unreadableSecrets = (snapshot: InstanceSettingsSnapshot): string[] =>
  [
    ['mail.resendApiKey', snapshot.mail.secretState.resendApiKey],
    ['mail.smtp.password', snapshot.mail.secretState.smtpPassword],
    ['oauth.google.clientSecret', snapshot.oauth.google.secretState.clientSecret],
    ['oauth.github.clientSecret', snapshot.oauth.github.secretState.clientSecret],
  ]
    .filter(([, state]) => state === 'unreadable')
    .map(([name]) => name);

/** Hash of the mail values (secrets included), so a consumer can tell when to rebuild its transport. */
export const fingerprintMail = (mail: MailSettings): string =>
  createHash('sha256')
    .update(JSON.stringify({ ...mail, toJSON: undefined }))
    .digest('hex')
    .slice(0, 16);

/**
 * Stable hash of every effective value, secrets included, so a secret rotation counts as a change.
 * `source` is left out: the switch from the defaults to the stored row changes nothing by itself.
 */
export const fingerprintSnapshot = (snapshot: InstanceSettingsSnapshot): string =>
  createHash('sha256')
    .update(
      JSON.stringify([
        snapshot.registrationOpen,
        { ...snapshot.mail, toJSON: undefined },
        { ...snapshot.oauth.google, toJSON: undefined },
        { ...snapshot.oauth.github, toJSON: undefined },
      ])
    )
    .digest('hex')
    .slice(0, 16);

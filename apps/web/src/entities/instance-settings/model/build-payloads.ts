import { isSecretChanged, toSecretPayload, type SecretFieldValue } from '@/shared/lib/secret-field';
import type {
  MailDriver,
  MailSettings,
  OAuthProviderSettings,
  UpdateMailPayload,
  UpdateOAuthProviderPayload,
} from './types';

export interface MailFormState {
  driver: MailDriver;
  fromEmail: string;
  smtpHost: string;
  smtpPort: string;
  smtpSecure: boolean;
  smtpRequireTls: boolean;
  smtpUser: string;
  smtpPassword: SecretFieldValue;
  resendApiKey: SecretFieldValue;
}

export interface OAuthFormState {
  enabled: boolean;
  clientId: string;
  clientSecret: SecretFieldValue;
  redirectUri: string;
}

/** Only what differs from the saved settings is sent; untouched secrets are omitted. */
export const buildMailPayload = (form: MailFormState, saved: MailSettings): UpdateMailPayload => {
  const payload: UpdateMailPayload = {};
  if (form.driver !== saved.driver) payload.driver = form.driver;

  const fromEmail = form.fromEmail.trim();
  if (fromEmail !== saved.fromEmail) payload.fromEmail = fromEmail;

  const smtp: NonNullable<UpdateMailPayload['smtp']> = {};
  const host = form.smtpHost.trim();
  if (host && host !== saved.smtp.host) smtp.host = host;
  const port = Number(form.smtpPort);
  if (form.smtpPort.trim() && port !== saved.smtp.port) smtp.port = port;
  if (form.smtpSecure !== saved.smtp.secure) smtp.secure = form.smtpSecure;
  if (form.smtpRequireTls !== saved.smtp.requireTls) smtp.requireTls = form.smtpRequireTls;
  const user = form.smtpUser.trim();
  if (user !== saved.smtp.user) smtp.user = user === '' ? null : user;
  const password = toSecretPayload(form.smtpPassword);
  if (password !== undefined) smtp.password = password;
  if (Object.keys(smtp).length > 0) payload.smtp = smtp;

  const resendApiKey = toSecretPayload(form.resendApiKey);
  if (resendApiKey !== undefined) payload.resendApiKey = resendApiKey;

  return payload;
};

/** Changes the user is likely asked to confirm with their password (the API has the last word). */
export const hasSensitiveMailChange = (payload: UpdateMailPayload): boolean =>
  payload.resendApiKey !== undefined ||
  payload.smtp?.host !== undefined ||
  payload.smtp?.user !== undefined ||
  payload.smtp?.password !== undefined;

export const buildOAuthPayload = (
  form: OAuthFormState,
  saved: OAuthProviderSettings
): UpdateOAuthProviderPayload => {
  const payload: UpdateOAuthProviderPayload = {};
  if (form.enabled !== saved.enabled) payload.enabled = form.enabled;

  const clientId = form.clientId.trim();
  if (clientId && clientId !== saved.clientId) payload.clientId = clientId;

  const clientSecret = toSecretPayload(form.clientSecret);
  if (clientSecret !== undefined) payload.clientSecret = clientSecret;

  const redirectUri = form.redirectUri.trim();
  if (redirectUri !== (saved.redirectUri ?? '')) payload.redirectUri = redirectUri || null;

  return payload;
};

export const hasSensitiveOAuthChange = (
  payload: UpdateOAuthProviderPayload,
  form: OAuthFormState
): boolean => payload.clientId !== undefined || isSecretChanged(form.clientSecret);

import type {
  MailSettings,
  OAuthProviderSettings,
} from '../../core/modules/instance-settings/instance-settings.types';
import type { UpdateMailSettingsDto } from '../dto/request/update-mail-settings.dto';
import type { UpdateOAuthSettingsDto } from '../dto/request/update-oauth-settings.dto';

const changes = <T>(patch: T | undefined, current: T): boolean =>
  patch !== undefined && patch !== current;

/**
 * SMTP host/user/password and the Resend key (where credentials go, or the credentials themselves),
 * plus `secure`/`requireTls`: weakening TLS lets mail and credentials be intercepted.
 */
export const isSensitiveMailChange = (current: MailSettings, patch: UpdateMailSettingsDto) =>
  changes(patch.smtp?.host, current.smtp.host) ||
  changes(patch.smtp?.secure, current.smtp.secure) ||
  changes(patch.smtp?.requireTls, current.smtp.requireTls) ||
  (patch.smtp?.user !== undefined && (patch.smtp.user ?? '') !== current.smtp.user) ||
  patch.smtp?.password !== undefined ||
  patch.resendApiKey !== undefined;

/** Client id (which app signs people in) and client secret. */
export const isSensitiveOAuthChange = (
  current: OAuthProviderSettings,
  patch: UpdateOAuthSettingsDto
) => changes(patch.clientId, current.clientId) || patch.clientSecret !== undefined;

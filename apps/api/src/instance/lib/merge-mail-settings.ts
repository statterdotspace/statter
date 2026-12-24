import type { MailSettings } from '../../core/modules/instance-settings/instance-settings.types';
import type { MailValues } from '../../core/modules/instance-settings/lib/settings-snapshot';
import type { UpdateMailSettingsDto } from '../dto/request/update-mail-settings.dto';
import { mergeNullable, mergeSecret, secretStateAfter } from './merge-fields';

/** Current settings + a PATCH body → the settings that would result (nothing is written). */
export const mergeMailSettings = (
  current: MailSettings,
  patch: UpdateMailSettingsDto
): MailValues => ({
  driver: patch.driver ?? current.driver,
  fromEmail: patch.fromEmail ?? current.fromEmail,
  resendApiKey: mergeSecret(patch.resendApiKey, current.resendApiKey),
  smtp: {
    host: patch.smtp?.host ?? current.smtp.host,
    port: patch.smtp?.port ?? current.smtp.port,
    secure: patch.smtp?.secure ?? current.smtp.secure,
    requireTls: patch.smtp?.requireTls ?? current.smtp.requireTls,
    user: mergeNullable(patch.smtp?.user, current.smtp.user),
    password: mergeSecret(patch.smtp?.password, current.smtp.password),
  },
  secretState: {
    resendApiKey: secretStateAfter(patch.resendApiKey, current.secretState.resendApiKey),
    smtpPassword: secretStateAfter(patch.smtp?.password, current.secretState.smtpPassword),
  },
});

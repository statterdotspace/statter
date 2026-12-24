import { safeErrorCode } from '../../core/lib/safe-error-code';
import { withTimeout } from '../../core/lib/with-timeout';
import type { MailSettings } from '../../core/modules/instance-settings/instance-settings.types';
import { createMailTransport } from '../../core/modules/mailer/transports/create-mail-transport';

export const MAIL_TEST_TIMEOUT_MS = 15_000;
const SUBJECT = 'Statter test email';
const BODY = 'This is a test message from your Statter instance.';

/**
 * Sends one test message. Resolves `null` on success, otherwise a code only (`ECONNREFUSED`, `ETIMEDOUT`,
 * `EAUTH`, `EHOSTBLOCKED`…): library messages can carry host names, user names or credentials.
 */
export const sendTestMail = async (
  mail: MailSettings,
  to: string,
  timeoutMs = MAIL_TEST_TIMEOUT_MS
): Promise<string | null> => {
  try {
    await withTimeout(
      createMailTransport(mail).send({ to, subject: SUBJECT, html: BODY, text: BODY }),
      timeoutMs
    );
    return null;
  } catch (error) {
    return safeErrorCode(error);
  }
};

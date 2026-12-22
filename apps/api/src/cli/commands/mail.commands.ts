import type { MailDriver } from '@statter/config';
import { isMailConfigured } from '../../core/modules/mailer/is-mail-configured';
import {
  EXIT,
  MAIL_SEND_TIMEOUT_MS,
  TEST_MAIL_BODY,
  TEST_MAIL_SUBJECT,
  USAGE,
} from '../constants/cli.constants';
import { CliFailure, CliUsageError, type CliCommand } from '../cli.types';
import { loadConfigOrFail } from '../lib/load-config';
import { parseFlags } from '../lib/parse-flags';
import { safeErrorCode } from '../lib/safe-error-code';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LENGTH = 254;

const withTimeout = <T>(work: Promise<T>, ms: number): Promise<T> => {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' })),
      ms
    );
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
};

export const mailStatusCommand: CliCommand = async (context) => {
  parseFlags(context.args, {}, USAGE.mailStatus);
  const config = await loadConfigOrFail(context);

  const lines = {
    driver: config.get<MailDriver>('mail.driver') ?? 'resend',
    from: config.get<string>('mail.fromEmail') ?? '',
    smtp_host: config.get<string>('mail.smtp.host') ?? '',
    smtp_port: config.get<number>('mail.smtp.port') ?? '',
    smtp_secure: config.get<boolean>('mail.smtp.secure') ?? false,
    smtp_require_tls: config.get<boolean>('mail.smtp.requireTls') ?? true,
    configured: isMailConfigured(config),
  };
  for (const [key, value] of Object.entries(lines)) context.io.out(`${key}=${value}`);
};

export const sendTestMailCommand: CliCommand = async (context) => {
  const { to } = parseFlags(context.args, { to: { type: 'string' } }, USAGE.sendTestMail);
  if (!to || to.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(to)) {
    throw new CliUsageError(USAGE.sendTestMail);
  }

  const config = await loadConfigOrFail(context);
  const driver = config.get<MailDriver>('mail.driver') ?? 'resend';

  if (driver === 'log') throw new CliFailure(EXIT.CONFIG, 'MAIL_DRIVER=log does not deliver mail');
  if (!isMailConfigured(config)) throw new CliFailure(EXIT.CONFIG, 'Mail is not configured');

  try {
    const transport = context.deps.createMailTransport(config);
    await withTimeout(
      transport.send({
        to,
        subject: TEST_MAIL_SUBJECT,
        html: TEST_MAIL_BODY,
        text: TEST_MAIL_BODY,
      }),
      context.deps.mailTimeoutMs ?? MAIL_SEND_TIMEOUT_MS
    );
  } catch (error) {
    throw new CliFailure(EXIT.FAILURE, `Failed to send: ${safeErrorCode(error)}`);
  }
  context.io.out(`sent via ${driver} to ${to}`);
};

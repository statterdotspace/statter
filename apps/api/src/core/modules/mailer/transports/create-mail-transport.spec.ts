import { ConfigService } from '@nestjs/config';
import { createMailTransport } from './create-mail-transport';
import { LogTransport } from './log.transport';
import { ResendTransport } from './resend.transport';
import { SmtpTransport } from './smtp.transport';

const configWith = (values: Record<string, unknown>) =>
  ({
    get: (key: string) => values[key],
    getOrThrow: (key: string) => {
      if (values[key] === undefined) throw new Error(`missing ${key}`);
      return values[key];
    },
  }) as unknown as ConfigService;

describe('createMailTransport', () => {
  it('uses resend by default', () => {
    const transport = createMailTransport(
      configWith({ 'mail.resendApiKey': 're_test', 'mail.fromEmail': 'a@example.com' })
    );
    expect(transport).toBeInstanceOf(ResendTransport);
  });

  it('uses smtp when configured', () => {
    const transport = createMailTransport(
      configWith({
        'mail.driver': 'smtp',
        'mail.fromEmail': 'a@example.com',
        'mail.smtp': { host: 'smtp.example.com', port: 587, secure: false, user: '', password: '' },
      })
    );
    expect(transport).toBeInstanceOf(SmtpTransport);
  });

  it('uses the log transport without needing any mail settings', () => {
    expect(createMailTransport(configWith({ 'mail.driver': 'log' }))).toBeInstanceOf(LogTransport);
  });
});

import { fakeSnapshot } from '../../instance-settings/testing/fake-settings';
import { createMailTransport } from './create-mail-transport';
import { LogTransport } from './log.transport';
import { ResendTransport } from './resend.transport';
import { SmtpTransport } from './smtp.transport';

describe('createMailTransport', () => {
  it('uses resend by default', () => {
    const { mail } = fakeSnapshot({
      mail: { driver: 'resend', resendApiKey: 're_test', fromEmail: 'a@example.com' },
    });
    expect(createMailTransport(mail)).toBeInstanceOf(ResendTransport);
  });

  it('uses smtp when configured', () => {
    const { mail } = fakeSnapshot({
      mail: { driver: 'smtp', fromEmail: 'a@example.com', smtp: { host: 'smtp.example.com' } },
    });
    expect(createMailTransport(mail)).toBeInstanceOf(SmtpTransport);
  });

  it('uses the log transport without needing any mail settings', () => {
    expect(createMailTransport(fakeSnapshot().mail)).toBeInstanceOf(LogTransport);
  });
});

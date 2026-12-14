import { createTransport } from 'nodemailer';
import { SmtpTransport } from './smtp.transport';

jest.mock('nodemailer', () => ({ createTransport: jest.fn(() => ({ sendMail: jest.fn() })) }));

const base = { host: 'smtp.example.com', port: 587, secure: false, user: '', password: '' };
const lastOptions = () => (createTransport as jest.Mock).mock.calls.at(-1)?.[0];

describe('SmtpTransport', () => {
  it('requires STARTTLS by default and sets timeouts', () => {
    new SmtpTransport(base, 'from@example.com');
    expect(lastOptions()).toMatchObject({
      requireTLS: true,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 10_000,
    });
  });

  it('does not demand STARTTLS on top of implicit TLS', () => {
    new SmtpTransport({ ...base, port: 465, secure: true }, 'from@example.com');
    expect(lastOptions()).toMatchObject({ secure: true, requireTLS: false });
  });

  it('allows plain text only when explicitly disabled', () => {
    new SmtpTransport({ ...base, requireTls: false }, 'from@example.com');
    expect(lastOptions()).toMatchObject({ requireTLS: false });
  });
});

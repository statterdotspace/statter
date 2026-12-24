import { createTransport } from 'nodemailer';
import { SMTP_HOST_BLOCKED } from '../smtp-host-guard';
import { SmtpTransport } from './smtp.transport';

const sendMail = jest.fn().mockResolvedValue(undefined);
jest.mock('nodemailer', () => ({ createTransport: jest.fn(() => ({ sendMail })) }));

const base = { host: 'smtp.example.com', port: 587, secure: false, user: '', password: '' };
const payload = { to: 'a@example.com', subject: 's', html: '<p>h</p>' };
const lastOptions = () => (createTransport as jest.Mock).mock.calls.at(-1)?.[0];
const resolveTo = (address: string) => jest.fn().mockResolvedValue(address);

describe('SmtpTransport', () => {
  beforeEach(() => (createTransport as jest.Mock).mockClear());

  it('requires STARTTLS by default and sets timeouts', async () => {
    await new SmtpTransport(base, 'from@example.com', resolveTo('10.0.0.5')).send(payload);
    expect(lastOptions()).toMatchObject({
      requireTLS: true,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 10_000,
    });
  });

  it('does not demand STARTTLS on top of implicit TLS', async () => {
    await new SmtpTransport(
      { ...base, port: 465, secure: true },
      'from@example.com',
      resolveTo('10.0.0.5')
    ).send(payload);
    expect(lastOptions()).toMatchObject({ secure: true, requireTLS: false });
  });

  it('allows plain text only when explicitly disabled', async () => {
    await new SmtpTransport(
      { ...base, requireTls: false },
      'from@example.com',
      resolveTo('10.0.0.5')
    ).send(payload);
    expect(lastOptions()).toMatchObject({ requireTLS: false });
  });

  it('connects to the vetted address and keeps the configured name for TLS', async () => {
    await new SmtpTransport(base, 'from@example.com', resolveTo('10.0.0.5')).send(payload);
    expect(lastOptions()).toMatchObject({ host: '10.0.0.5', servername: 'smtp.example.com' });
  });

  it('does not connect when the host is rejected', async () => {
    const rejected = jest
      .fn()
      .mockRejectedValue(Object.assign(new Error('no'), { code: SMTP_HOST_BLOCKED }));
    await expect(
      new SmtpTransport(base, 'from@example.com', rejected).send(payload)
    ).rejects.toMatchObject({ code: SMTP_HOST_BLOCKED });
    expect(createTransport).not.toHaveBeenCalled();
  });
});

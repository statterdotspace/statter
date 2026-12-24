import { fakeSnapshot } from '../../core/modules/instance-settings/testing/fake-settings';
import { createMailTransport } from '../../core/modules/mailer/transports/create-mail-transport';
import { sendTestMail } from './send-test-mail';

jest.mock('../../core/modules/mailer/transports/create-mail-transport');

const { mail } = fakeSnapshot({ mail: { driver: 'smtp', fromEmail: 'a@b.co', smtp: { host: 'h' } } });
const use = (send: jest.Mock) => (createMailTransport as jest.Mock).mockReturnValue({ send });

describe('sendTestMail', () => {
  it('sends to the given address and resolves null on success', async () => {
    const send = jest.fn().mockResolvedValue(undefined);
    use(send);
    await expect(sendTestMail(mail, 'admin@example.com')).resolves.toBeNull();
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ to: 'admin@example.com' }));
  });

  it('returns the error code only, never the message', async () => {
    use(jest.fn().mockRejectedValue(Object.assign(new Error('535 mailer:SECRET_PW'), { code: 'EAUTH' })));
    await expect(sendTestMail(mail, 'a@example.com')).resolves.toBe('EAUTH');
  });

  it('does not trust a code that looks like a message', async () => {
    use(jest.fn().mockRejectedValue(Object.assign(new Error('x'), { code: 'bad SECRET_PW value' })));
    await expect(sendTestMail(mail, 'a@example.com')).resolves.toBe('unknown');
  });

  it('times out a transport that never answers', async () => {
    use(jest.fn(() => new Promise<void>(() => undefined)));
    await expect(sendTestMail(mail, 'a@example.com', 20)).resolves.toBe('ETIMEDOUT');
  });

  it('reports a transport that cannot even be built', async () => {
    (createMailTransport as jest.Mock).mockImplementation(() => {
      throw Object.assign(new Error('no key'), { code: 'ERR_BAD' });
    });
    await expect(sendTestMail(mail, 'a@example.com')).resolves.toBe('ERR_BAD');
  });
});

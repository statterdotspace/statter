import { Logger } from '@nestjs/common';
import { LogTransport } from './log.transport';

describe('LogTransport', () => {
  it('warns that nothing was sent and includes the body', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);

    await new LogTransport().send({ to: 'a@example.com', subject: 'Code', html: '<b>1</b>', text: 'code 123456' });

    expect(warn).toHaveBeenCalledTimes(1);
    const message = String(warn.mock.calls[0][0]);
    expect(message).toContain('MAIL_DRIVER=log: email not sent');
    expect(message).toContain('a@example.com');
    expect(message).toContain('code 123456');
    warn.mockRestore();
  });
});

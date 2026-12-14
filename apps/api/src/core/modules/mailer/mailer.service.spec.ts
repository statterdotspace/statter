import { ConfigService } from '@nestjs/config';
import { MailerService } from './mailer.service';
import { createMailTransport } from './transports/create-mail-transport';

jest.mock('./transports/create-mail-transport');

const payload = { to: 'a@example.com', subject: 's', html: '<p>h</p>' };

describe('MailerService', () => {
  const build = (transport: { send: jest.Mock; sendMany: jest.Mock }) => {
    (createMailTransport as jest.Mock).mockReturnValue(transport);
    const service = new MailerService({} as ConfigService);
    const logError = jest.spyOn(service['logger'], 'error').mockImplementation(() => undefined);
    return { service, logError };
  };

  it('delivers through the transport', async () => {
    const transport = {
      send: jest.fn().mockResolvedValue(undefined),
      sendMany: jest.fn().mockResolvedValue(undefined),
    };
    const { service, logError } = build(transport);
    await service.send(payload);
    await service.sendMany([payload]);
    expect(transport.send).toHaveBeenCalledWith(payload);
    expect(transport.sendMany).toHaveBeenCalledWith([payload]);
    expect(logError).not.toHaveBeenCalled();
  });

  it('logs a transport failure instead of throwing, for single and batch sends', async () => {
    const failure = new Error('rejected');
    const { service, logError } = build({
      send: jest.fn().mockRejectedValue(failure),
      sendMany: jest.fn().mockRejectedValue(failure),
    });
    await expect(service.send(payload)).resolves.toBeUndefined();
    await expect(service.sendMany([payload])).resolves.toBeUndefined();
    expect(logError).toHaveBeenCalledTimes(2);
  });
});

import { fakeSettingsProvider } from '../instance-settings/testing/fake-settings';
import { MailerService } from './mailer.service';
import { createMailTransport } from './transports/create-mail-transport';

jest.mock('./transports/create-mail-transport');

const payload = { to: 'a@example.com', subject: 's', html: '<p>h</p>' };

describe('MailerService', () => {
  beforeEach(() => (createMailTransport as jest.Mock).mockReset());

  const build = (transport: { send: jest.Mock; sendMany: jest.Mock }) => {
    (createMailTransport as jest.Mock).mockReturnValue(transport);
    const settings = fakeSettingsProvider({ mail: { driver: 'resend', resendApiKey: 're_1' } });
    const service = new MailerService(settings.provider);
    const logError = jest.spyOn(service['logger'], 'error').mockImplementation(() => undefined);
    return { service, logError, settings };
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

  it('builds the transport once while the mail settings stay the same', async () => {
    const { service, settings } = build({
      send: jest.fn().mockResolvedValue(undefined),
      sendMany: jest.fn(),
    });
    await service.send(payload);
    settings.set({ mail: { driver: 'resend', resendApiKey: 're_1' } });
    await service.send(payload);
    expect(createMailTransport).toHaveBeenCalledTimes(1);
  });

  it('rebuilds the transport when the mail settings change', async () => {
    const { service, settings } = build({
      send: jest.fn().mockResolvedValue(undefined),
      sendMany: jest.fn(),
    });
    await service.send(payload);
    settings.set({ mail: { driver: 'resend', resendApiKey: 're_2' } });
    await service.send(payload);
    expect(createMailTransport).toHaveBeenCalledTimes(2);
    expect(createMailTransport).toHaveBeenLastCalledWith(
      expect.objectContaining({ resendApiKey: 're_2' })
    );
  });

  it('falls back to the log transport when the settings cannot build one', async () => {
    (createMailTransport as jest.Mock).mockImplementation(() => {
      throw new Error('missing key');
    });
    const service = new MailerService(fakeSettingsProvider({ mail: { driver: 'resend' } }).provider);
    const logError = jest.spyOn(service['logger'], 'error').mockImplementation(() => undefined);
    await expect(service.send(payload)).resolves.toBeUndefined();
    expect(logError).toHaveBeenCalledWith(
      'Failed to build the mail transport; falling back to the log',
      expect.any(Error)
    );
  });
});

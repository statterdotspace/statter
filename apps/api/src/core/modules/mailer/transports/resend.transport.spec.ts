import { Resend } from 'resend';
import { safeErrorCode } from '../../../../cli/lib/safe-error-code';
import { ResendTransport } from './resend.transport';

jest.mock('resend');

const API_KEY = 're_secret_api_key';
const payload = { to: 'a@example.com', subject: 's', html: '<p>h</p>' };

const clientWith = (emails: jest.Mock, batch: jest.Mock = jest.fn()) => {
  (Resend as unknown as jest.Mock).mockImplementation(() => ({
    emails: { send: emails },
    batch: { send: batch },
  }));
  return new ResendTransport(API_KEY, 'from@example.com');
};

describe('ResendTransport', () => {
  it('resolves when the API accepts the message', async () => {
    const send = jest.fn().mockResolvedValue({ data: { id: '1' }, error: null });
    await expect(clientWith(send).send(payload)).resolves.toBeUndefined();
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ from: 'from@example.com', to: 'a@example.com' })
    );
  });

  it('throws when the SDK reports an error, exposing only its name as the code', async () => {
    const send = jest.fn().mockResolvedValue({
      data: null,
      error: { name: 'invalid_api_key', message: `API key ${API_KEY} is invalid`, statusCode: 403 },
    });
    const error = await clientWith(send)
      .send(payload)
      .catch((caught: Error) => caught);

    expect(error).toBeInstanceOf(Error);
    expect(safeErrorCode(error)).toBe('invalid_api_key');
    expect((error as Error).message).not.toContain(API_KEY);
  });

  it('throws for a rejected batch too', async () => {
    const batch = jest
      .fn()
      .mockResolvedValue({ data: null, error: { name: 'rate_limit_exceeded', message: 'x' } });
    await expect(clientWith(jest.fn(), batch).sendMany([payload])).rejects.toMatchObject({
      code: 'rate_limit_exceeded',
    });
  });
});

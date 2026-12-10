import { ArgumentsHost, ForbiddenException, HttpException } from '@nestjs/common';
import { providerError, unsafeUrlError } from '../lib/safe-http';
import { HttpExceptionFilter } from './http-exception.filter';

const run = (exception: unknown) => {
  const json = jest.fn();
  const response = { status: jest.fn().mockReturnValue({ json }) };
  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => ({ url: '/api/x', method: 'GET' }),
    }),
  } as unknown as ArgumentsHost;

  new HttpExceptionFilter().catch(exception, host);

  return { status: response.status.mock.calls[0][0] as number, body: json.mock.calls[0][0] };
};

describe('HttpExceptionFilter', () => {
  it('keeps the status and message of ordinary HTTP exceptions', () => {
    expect(run(new ForbiddenException('No access'))).toMatchObject({
      status: 403,
      body: { statusCode: 403, message: 'No access' },
    });
    expect(run(new HttpException('Teapot', 418))).toMatchObject({ status: 418 });
  });

  it.each([
    ['a provider 404', providerError('GET api.github.com/x responded 404', 404)],
    ['a provider 401', providerError('responded 401', 401)],
    ['a network failure', providerError('network error', null)],
    ['an unsafe URL', unsafeUrlError('Not a valid URL')],
  ])('never lets %s out with its own status', (_case, error) => {
    const { status, body } = run(error);

    expect(status).toBe(500);
    expect(body.statusCode).toBe(500);
  });
});

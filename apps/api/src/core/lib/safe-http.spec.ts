import { HttpException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import axios, { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import {
  assertPublicUrl,
  isBlockedAddress,
  parseSafeUrl,
  getProviderStatus,
  getRetryAfterSeconds,
  isProviderError,
  isUnsafeUrlError,
  providerError,
  unsafeUrlError,
  safeRequest,
  UNSAFE_DESTINATION_MESSAGE,
} from './safe-http';

jest.mock('dns/promises', () => ({
  lookup: jest.fn((host: string) =>
    host === 'localhost'
      ? Promise.resolve([{ address: '127.0.0.1', family: 4 }])
      : Promise.reject(
          Object.assign(new Error(`getaddrinfo ENOTFOUND ${host}`), { code: 'ENOTFOUND' })
        )
  ),
}));

describe('isBlockedAddress', () => {
  it.each([
    '127.0.0.1',
    '10.0.0.1',
    '10.255.255.255',
    '172.16.0.1',
    '192.168.1.1',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '::1',
    '::',
    'fe80::1',
    'fd00::1',
    '::ffff:10.0.0.1',
    '::ffff:127.0.0.1',
    '::ffff:a9fe:a9fe',
    '::a00:1',
    '::7f00:1',
    '::ffff:0:a00:1',
    '::ffff:0:7f00:1',
    '2002:a00:1::',
    '2001:0:4136:e378::1',
    '100::1',
    'fec0::1',
    '192.88.99.1',
    'not-an-ip',
  ])('blocks %s', (address) => {
    expect(isBlockedAddress(address)).toBe(true);
  });

  it.each(['140.82.112.3', '1.1.1.1', '::ffff:8.8.8.8', '2606:4700:4700::1111'])(
    'allows %s',
    (address) => {
      expect(isBlockedAddress(address)).toBe(false);
    }
  );
});

describe('parseSafeUrl', () => {
  it.each([
    ['plain http', 'http://gitlab.example.com'],
    ['loopback', 'https://127.0.0.1'],
    ['decimal loopback', 'https://2130706433/'],
    ['hex loopback', 'https://0x7f.0.0.1/'],
    ['metadata endpoint', 'https://169.254.169.254/latest/meta-data'],
    ['private range', 'https://10.0.0.1'],
    ['IPv6 loopback', 'https://[::1]/'],
    ['IPv4-mapped private', 'https://[::ffff:10.0.0.1]/'],
    ['credentials', 'https://user:pass@gitlab.example.com'],
    ['non-https port', 'https://gitlab.example.com:22/'],
    ['internal service port', 'https://gitlab.example.com:6379/'],
    ['garbage', 'not a url'],
  ])('rejects %s', (_case, url) => {
    expect(() => parseSafeUrl(url)).toThrow();
  });

  it('accepts a public https URL on 443 or 8443', () => {
    expect(parseSafeUrl('https://gitlab.example.com/api').hostname).toBe('gitlab.example.com');
    expect(parseSafeUrl('https://gitlab.example.com:443/api').port).toBe('');
    expect(parseSafeUrl('https://gitlab.example.com:8443/api').port).toBe('8443');
  });
});

describe('assertPublicUrl', () => {
  it('resolves names and refuses ones that point inside', async () => {
    await expect(assertPublicUrl('https://localhost/')).rejects.toThrow(UNSAFE_DESTINATION_MESSAGE);
  });

  it('says the same about names that do not resolve — no DNS oracle', async () => {
    await expect(assertPublicUrl('https://nonexistent.invalid/')).rejects.toThrow(
      UNSAFE_DESTINATION_MESSAGE
    );
  });
});

describe('safeRequest', () => {
  it('refuses a blocked destination before sending anything', async () => {
    await expect(safeRequest({ method: 'GET', url: 'https://169.254.169.254/' })).rejects.toThrow(
      UNSAFE_DESTINATION_MESSAGE
    );
  });

  const failWith = (status: number, headers: Record<string, string>) => {
    const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
    return new AxiosError('failed', 'ERR_BAD_REQUEST', config, null, {
      status,
      statusText: '',
      headers,
      config,
      data: { message: 'secret body' },
    });
  };

  afterEach(() => jest.restoreAllMocks());

  it.each([
    ['secondary rate limit (Retry-After)', { 'retry-after': '120' }, 120],
    ['primary quota (remaining 0)', { 'x-ratelimit-remaining': '0' }, null],
  ])('treats GitHub 403 %s as 429', async (_case, headers, retryAfter) => {
    jest.spyOn(axios, 'request').mockRejectedValue(failWith(403, headers));

    const error = await safeRequest({ method: 'GET', url: 'https://api.github.com/user' }).catch(
      (caught: unknown) => caught
    );

    expect(isProviderError(error)).toBe(true);
    expect(getProviderStatus(error)).toBe(429);
    if (retryAfter !== null) expect(getRetryAfterSeconds(error)).toBe(retryAfter);
  });

  it('keeps a plain 403 a 403 and never carries the body', async () => {
    jest.spyOn(axios, 'request').mockRejectedValue(failWith(403, {}));

    const error = (await safeRequest({ method: 'GET', url: 'https://api.github.com/user' }).catch(
      (caught: unknown) => caught
    )) as HttpException;

    expect(getProviderStatus(error)).toBe(403);
    expect(error.message).not.toContain('secret body');
  });

  it('does not leak network error codes', async () => {
    const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
    jest
      .spyOn(axios, 'request')
      .mockRejectedValue(new AxiosError('connect ECONNREFUSED', 'ECONNREFUSED', config));

    const error = (await safeRequest({ method: 'GET', url: 'https://api.github.com/user' }).catch(
      (caught: unknown) => caught
    )) as HttpException;

    expect(getProviderStatus(error)).toBeNull();
    expect(error.getStatus()).toBe(502);
    expect(error.message).not.toContain('ECONNREFUSED');
  });
});

describe('error type guards', () => {
  it('recognise only the errors made by the factories', () => {
    const provider = providerError('responded 404', 404, 30);
    const unsafe = unsafeUrlError('blocked');

    expect(isProviderError(provider)).toBe(true);
    expect(isUnsafeUrlError(provider)).toBe(false);
    expect(isUnsafeUrlError(unsafe)).toBe(true);
    expect(isProviderError(unsafe)).toBe(false);
    expect(getProviderStatus(provider)).toBe(404);
    expect(getRetryAfterSeconds(provider)).toBe(30);
    expect(provider.message).toBe('responded 404');
    expect(unsafe.getStatus()).toBe(422);
  });

  it('keep a network failure apart from a 502 answered by the provider', () => {
    expect(getProviderStatus(providerError('network error', null))).toBeNull();
    expect(getProviderStatus(providerError('responded 502', 502))).toBe(502);
  });

  it.each([
    ['a Nest exception', new UnauthorizedException()],
    ['a Nest exception with an object body', new NotFoundException('Workspace not found')],
    ['an HttpException with a string body', new HttpException('provider_error', 401)],
    [
      'an HttpException with a look-alike code only in the message',
      new HttpException({ message: 'unsafe_url' }, 400),
    ],
    ['a plain Error', new Error('provider_error')],
    ['a string', 'provider_error'],
    ['null', null],
  ])('do not match %s', (_case, error) => {
    expect(isProviderError(error)).toBe(false);
    expect(isUnsafeUrlError(error)).toBe(false);
    expect(getProviderStatus(error)).toBeNull();
    expect(getRetryAfterSeconds(error)).toBeNull();
  });
});

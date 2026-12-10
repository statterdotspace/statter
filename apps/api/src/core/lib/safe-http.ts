import { BlockList, isIP, type LookupFunction } from 'net';
import { lookup as dnsLookup } from 'dns';
import { lookup as dnsLookupAsync } from 'dns/promises';
import { Agent as HttpsAgent } from 'https';
import { HttpException, HttpStatus } from '@nestjs/common';
import axios, { AxiosError, type AxiosRequestConfig, type AxiosResponse } from 'axios';

const REQUEST_TIMEOUT_MS = 10_000;
const MAX_CONTENT_LENGTH = 1024 * 1024;

const blockedRanges = new BlockList();

for (const [network, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const) {
  blockedRanges.addSubnet(network, prefix, 'ipv4');
}

for (const [network, prefix] of [
  ['::', 96],
  ['::ffff:0:0:0', 96],
  ['64:ff9b::', 96],
  ['64:ff9b:1::', 48],
  ['100::', 64],
  ['2001::', 32],
  ['2001:db8::', 32],
  ['2002::', 16],
  ['fc00::', 7],
  ['fe80::', 10],
  ['fec0::', 10],
  ['ff00::', 8],
] as const) {
  blockedRanges.addSubnet(network, prefix, 'ipv6');
}

const MAPPED_IPV4_PREFIX = '::ffff:';

const toIpv4IfMapped = (address: string): string => {
  const lower = address.toLowerCase();
  if (!lower.startsWith(MAPPED_IPV4_PREFIX)) return address;

  const tail = lower.slice(MAPPED_IPV4_PREFIX.length);
  if (tail.startsWith('0:')) return address;
  if (isIP(tail) === 4) return tail;

  const hextets = tail.split(':');
  if (hextets.length !== 2 || !hextets.every((part) => /^[0-9a-f]{1,4}$/.test(part))) {
    return address;
  }
  const [high, low] = hextets.map((part) => parseInt(part, 16));
  return [high >> 8, high & 0xff, low >> 8, low & 0xff].join('.');
};

export const isBlockedAddress = (address: string): boolean => {
  const normalized = toIpv4IfMapped(address);
  const family = isIP(normalized);
  if (family === 0) return true;
  return blockedRanges.check(normalized, family === 4 ? 'ipv4' : 'ipv6');
};

export const SafeHttpErrorCode = {
  PROVIDER_ERROR: 'provider_error',
  UNSAFE_URL: 'unsafe_url',
} as const;

interface SafeHttpErrorBody {
  code: (typeof SafeHttpErrorCode)[keyof typeof SafeHttpErrorCode];
  message: string;
  providerStatus?: number | null;
  retryAfterSeconds?: number | null;
}

const hasCode = (error: unknown, code: SafeHttpErrorBody['code']): error is HttpException => {
  if (!(error instanceof HttpException)) return false;
  const response = error.getResponse();
  return typeof response === 'object' && (response as { code?: unknown }).code === code;
};

export const isUnsafeUrlError = (error: unknown): error is HttpException =>
  hasCode(error, SafeHttpErrorCode.UNSAFE_URL);

export const isProviderError = (error: unknown): error is HttpException =>
  hasCode(error, SafeHttpErrorCode.PROVIDER_ERROR);

export const unsafeUrlError = (message: string): HttpException =>
  new HttpException(
    { code: SafeHttpErrorCode.UNSAFE_URL, message },
    HttpStatus.UNPROCESSABLE_ENTITY
  );

export const providerError = (
  message: string,
  status: number | null,
  retryAfterSeconds: number | null = null
): HttpException =>
  new HttpException(
    {
      code: SafeHttpErrorCode.PROVIDER_ERROR,
      message,
      providerStatus: status,
      retryAfterSeconds,
    },
    status ?? HttpStatus.BAD_GATEWAY
  );

export const getProviderStatus = (error: unknown): number | null =>
  isProviderError(error)
    ? ((error.getResponse() as SafeHttpErrorBody).providerStatus ?? null)
    : null;

export const getRetryAfterSeconds = (error: unknown): number | null =>
  isProviderError(error)
    ? ((error.getResponse() as SafeHttpErrorBody).retryAfterSeconds ?? null)
    : null;

export const UNSAFE_DESTINATION_MESSAGE = 'Destination is not reachable or not allowed';

const ALLOWED_PORTS = new Set(['', '443', '8443']);

const unbracket = (hostname: string): string =>
  hostname.startsWith('[') && hostname.endsWith(']') ? hostname.slice(1, -1) : hostname;

export const parseSafeUrl = (value: string): URL => {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw unsafeUrlError('Not a valid URL');
  }

  if (url.protocol !== 'https:') {
    throw unsafeUrlError('Only https URLs are allowed');
  }
  if (url.username || url.password) {
    throw unsafeUrlError('URLs with credentials are not allowed');
  }

  const host = unbracket(url.hostname);
  if (!ALLOWED_PORTS.has(url.port) || (isIP(host) && isBlockedAddress(host))) {
    throw unsafeUrlError(UNSAFE_DESTINATION_MESSAGE);
  }

  return url;
};

export const assertPublicUrl = async (value: string): Promise<URL> => {
  const url = parseSafeUrl(value);
  const host = unbracket(url.hostname);
  if (isIP(host)) return url;

  let addresses: string[];
  try {
    addresses = (await dnsLookupAsync(host, { all: true, verbatim: true })).map(
      (entry) => entry.address
    );
  } catch {
    throw unsafeUrlError(UNSAFE_DESTINATION_MESSAGE);
  }

  if (!addresses.length || addresses.some(isBlockedAddress)) {
    throw unsafeUrlError(UNSAFE_DESTINATION_MESSAGE);
  }

  return url;
};

export const safeLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { all: true, verbatim: true }, (error, addresses) => {
    if (error) {
      callback(error, '', 0);
      return;
    }

    const list = Array.isArray(addresses) ? addresses : [];
    const wanted = list.filter((entry) => !options.family || entry.family === options.family);
    const chosen = wanted[0] ?? list[0];

    if (!chosen || list.some((entry) => isBlockedAddress(entry.address))) {
      callback(unsafeUrlError(UNSAFE_DESTINATION_MESSAGE), '', 0);
      return;
    }

    if (options.all) {
      (callback as unknown as (err: null, addresses: typeof list) => void)(null, [chosen]);
      return;
    }

    callback(null, chosen.address, chosen.family);
  });
};

const safeAgent = new HttpsAgent({ keepAlive: true, lookup: safeLookup });

const parseRetryAfter = (value: unknown): number | null => {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  if (typeof value === 'string' && !value.trim()) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds;

  const date = Date.parse(String(value));
  if (Number.isNaN(date)) return null;
  return Math.max(0, Math.round((date - Date.now()) / 1000));
};

export interface SafeRequestConfig {
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  url: string;
  headers?: Record<string, string>;
  data?: unknown;
  params?: Record<string, string | number | undefined>;
}

export const safeRequest = async <T>(config: SafeRequestConfig): Promise<AxiosResponse<T>> => {
  const url = parseSafeUrl(config.url);
  const label = `${config.method} ${url.host}${url.pathname}`;

  const request: AxiosRequestConfig = {
    method: config.method,
    url: url.toString(),
    headers: config.headers,
    data: config.data,
    params: config.params,
    httpsAgent: safeAgent,
    proxy: false,
    maxRedirects: 0,
    timeout: REQUEST_TIMEOUT_MS,
    maxContentLength: MAX_CONTENT_LENGTH,
    maxBodyLength: MAX_CONTENT_LENGTH,
    responseType: 'json',
  };

  try {
    return await axios.request<T>(request);
  } catch (error) {
    if (error instanceof AxiosError) {
      if (isUnsafeUrlError(error.cause)) throw error.cause;

      const headers = error.response?.headers ?? {};
      const retryAfterHeader = parseRetryAfter(headers['retry-after']);
      const isRateLimited =
        error.response?.status === HttpStatus.FORBIDDEN &&
        (String(headers['x-ratelimit-remaining']) === '0' || retryAfterHeader !== null);
      const status = isRateLimited ? 429 : (error.response?.status ?? null);
      const resetAt = Number(headers['x-ratelimit-reset']);
      const retryAfter =
        retryAfterHeader ??
        (isRateLimited && Number.isFinite(resetAt) && resetAt > 0
          ? Math.max(0, Math.round(resetAt - Date.now() / 1000))
          : null);
      throw providerError(
        status ? `${label} responded ${status}` : `${label} failed: network error`,
        status,
        retryAfter
      );
    }
    if (isUnsafeUrlError(error)) throw error;
    throw providerError(`${label} failed`, null);
  }
};

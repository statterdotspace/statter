import { request as httpRequest, IncomingMessage } from 'http';
import { request as httpsRequest, RequestOptions } from 'https';
import { Socket } from 'net';
import { TLSSocket } from 'tls';
import { CheckTimingPhases } from '@statter/utils';

/** One hop of a request, with every millisecond attributed to a layer. */
export interface TimedResponse {
  statusCode: number;
  headers: Record<string, string | string[] | undefined>;
  body: Buffer;
  /** Content-Length when the server sent one, byte count otherwise. */
  responseSizeBytes: number | null;
  totalMs: number;
  phases: CheckTimingPhases;
  /** `location` of a 3xx, already resolved against the request URL. */
  redirectTo: string | null;
}

export class TimedRequestError extends Error {
  constructor(
    message: string,
    /** True when the socket ran out of time rather than being refused. */
    readonly isTimeout: boolean,
    readonly elapsedMs: number
  ) {
    super(message);
    this.name = 'TimedRequestError';
  }
}

const REDIRECT_CODES = new Set([301, 302, 303, 307, 308]);

const emptyPhases = (): CheckTimingPhases => ({
  dnsMs: null,
  tcpMs: null,
  tlsMs: null,
  ttfbMs: null,
  transferMs: null,
});

/**
 * Performs a single request and reports how long each layer took.
 *
 * Node only emits `lookup`/`connect`/`secureConnect` while a socket is being
 * established, so the agent is disabled: a pooled connection would silently
 * skip the handshake and report phases that never happened.
 */
export const timedRequest = (
  targetUrl: string,
  options: { timeoutMs: number; maxBodyBytes: number; headers?: Record<string, string> }
): Promise<TimedResponse> => {
  const url = new URL(targetUrl);
  const isHttps = url.protocol === 'https:';
  const send = isHttps ? httpsRequest : httpRequest;

  return new Promise<TimedResponse>((resolve, reject) => {
    const startedAt = process.hrtime.bigint();
    const sinceStartMs = (): number => Number(process.hrtime.bigint() - startedAt) / 1e6;

    let dnsEndMs: number | null = null;
    let tcpEndMs: number | null = null;
    let tlsEndMs: number | null = null;
    let firstByteMs: number | null = null;
    let settled = false;

    const requestOptions: RequestOptions = {
      method: 'GET',
      // A fresh socket per check — see the note above about pooled connections.
      agent: false,
      timeout: options.timeoutMs,
      headers: { 'user-agent': 'Statter/1.0 (+https://statter.space)', ...options.headers },
    };

    const req = send(url, requestOptions, (res: IncomingMessage) => {
      firstByteMs = sinceStartMs();

      const chunks: Buffer[] = [];
      let received = 0;

      res.on('data', (chunk: Buffer) => {
        received += chunk.length;
        // Keep only what the keyword scan can use; the rest is drained.
        if (received <= options.maxBodyBytes) chunks.push(chunk);
      });

      res.on('end', () => {
        if (settled) return;
        settled = true;

        const totalMs = sinceStartMs();
        const handshakeEndMs = tlsEndMs ?? tcpEndMs ?? dnsEndMs ?? 0;
        const body = Buffer.concat(chunks);

        const contentLength = Number(res.headers['content-length']);

        resolve({
          statusCode: res.statusCode ?? 0,
          headers: res.headers,
          body,
          responseSizeBytes: Number.isFinite(contentLength) ? contentLength : received,
          totalMs: Math.round(totalMs),
          phases: {
            dnsMs: dnsEndMs === null ? null : Math.round(dnsEndMs),
            tcpMs: tcpEndMs === null ? null : Math.round(tcpEndMs - (dnsEndMs ?? 0)),
            tlsMs: tlsEndMs === null ? null : Math.round(tlsEndMs - (tcpEndMs ?? 0)),
            ttfbMs:
              firstByteMs === null ? null : Math.max(0, Math.round(firstByteMs - handshakeEndMs)),
            transferMs:
              firstByteMs === null ? null : Math.max(0, Math.round(totalMs - firstByteMs)),
          },
          redirectTo: getRedirect(res, url),
        });
      });

      res.on('error', (error: Error) => {
        if (settled) return;
        settled = true;
        reject(new TimedRequestError(error.message, false, Math.round(sinceStartMs())));
      });
    });

    req.on('socket', (socket: Socket) => {
      socket.once('lookup', () => {
        dnsEndMs = sinceStartMs();
      });
      socket.once('connect', () => {
        tcpEndMs = sinceStartMs();
      });
      if (isHttps) {
        (socket as TLSSocket).once('secureConnect', () => {
          tlsEndMs = sinceStartMs();
        });
      }
    });

    req.on('timeout', () => {
      if (settled) return;
      settled = true;
      const elapsed = Math.round(sinceStartMs());
      req.destroy();
      reject(new TimedRequestError(`Request timed out after ${elapsed}ms`, true, elapsed));
    });

    req.on('error', (error: Error) => {
      if (settled) return;
      settled = true;
      reject(new TimedRequestError(error.message, false, Math.round(sinceStartMs())));
    });

    req.end();
  });
};

const getRedirect = (res: IncomingMessage, base: URL): string | null => {
  if (!res.statusCode || !REDIRECT_CODES.has(res.statusCode)) return null;

  const location = res.headers.location;
  if (!location) return null;

  try {
    return new URL(location, base).toString();
  } catch {
    return null;
  }
};

/** Adds two phase sets, treating null as "this hop didn't measure it". */
export const addPhases = (a: CheckTimingPhases, b: CheckTimingPhases): CheckTimingPhases => {
  const sum = (left: number | null, right: number | null): number | null => {
    if (left === null) return right;
    if (right === null) return left;
    return left + right;
  };

  return {
    dnsMs: sum(a.dnsMs, b.dnsMs),
    tcpMs: sum(a.tcpMs, b.tcpMs),
    tlsMs: sum(a.tlsMs, b.tlsMs),
    ttfbMs: sum(a.ttfbMs, b.ttfbMs),
    transferMs: sum(a.transferMs, b.transferMs),
  };
};

export const zeroPhases = emptyPhases;

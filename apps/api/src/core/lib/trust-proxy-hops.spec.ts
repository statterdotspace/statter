import express from 'express';
import request from 'supertest';
import { checkTrustProxyHops, trustProxyHops } from './trust-proxy-hops';

// The chain as the api sees it: Caddy (or web's SSR call) is the socket peer, and Caddy has
// appended the address of whoever connected to it. Behind your own proxy that is the proxy, which
// appended the client before it; a client may have sent a forged entry in front of everything.
const clientIp = (hops: number, forwardedFor: string) => {
  const app = express();
  app.set('trust proxy', hops);
  app.get('/', (req, res) => {
    res.send(req.ip);
  });
  return request(app).get('/').set('X-Forwarded-For', forwardedFor);
};

describe('client IP with TRUST_PROXY_HOPS', () => {
  it('direct: 1 hop (Caddy) takes the address Caddy saw, ignoring a forged entry', async () => {
    // Caddy replaced the forged header of an untrusted client with its own peer address.
    await clientIp(1, '203.0.113.7').expect(200, '203.0.113.7');
  });

  it('behind your proxy: 2 hops take the client your proxy saw, not what the client claimed', async () => {
    await clientIp(2, '6.6.6.6, 203.0.113.7, 172.18.0.1').expect(200, '203.0.113.7');
  });

  it('a direct hit on Caddy around your proxy still yields the real peer', async () => {
    // Caddy does not trust that peer, so it replaced X-Forwarded-For with the peer address alone.
    await clientIp(2, '198.51.100.9').expect(200, '198.51.100.9');
  });
});

describe('trustProxyHops', () => {
  it('treats an unset or blank value as no trusted proxy', () => {
    expect(trustProxyHops(undefined)).toBe(0);
    expect(trustProxyHops('')).toBe(0);
    expect(trustProxyHops('  ')).toBe(0);
  });

  it('returns the count: Caddy alone, and Caddy behind your own proxy', () => {
    expect(trustProxyHops('1')).toBe(1);
    expect(trustProxyHops(' 2 ')).toBe(2);
    expect(trustProxyHops('10')).toBe(10);
  });

  it.each(['-1', '1.5', 'two', '1e1', '0x2', '11', 'true'])('refuses %p instead of trusting nobody', (value) => {
    expect(() => trustProxyHops(value)).toThrow(/TRUST_PROXY_HOPS must be a whole number from 0 to 10/);
  });
});

describe('checkTrustProxyHops', () => {
  it('accepts 0-10 and names the problem otherwise', () => {
    expect(checkTrustProxyHops('0')).toBeNull();
    expect(checkTrustProxyHops('3')).toBeNull();
    expect(checkTrustProxyHops('abc')).toMatch(/whole number from 0 to 10/);
  });
});

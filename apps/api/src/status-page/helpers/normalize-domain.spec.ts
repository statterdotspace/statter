import { isValidDomain, formatDomain } from './normalize-domain';
import { isIpAllowed } from './match-ip';

describe('normalizeDomain', () => {
  it('reduces user input to a bare hostname', () => {
    expect(formatDomain('  HTTPS://Status.Acme.com/path?x=1  ')).toBe('status.acme.com');
    expect(formatDomain('http://status.acme.com')).toBe('status.acme.com');
    expect(formatDomain('status.acme.com:8443')).toBe('status.acme.com');
    expect(formatDomain('status.acme.com.')).toBe('status.acme.com');
  });
});

describe('isValidDomain', () => {
  it('accepts public hostnames', () => {
    expect(isValidDomain('status.acme.com')).toBe(true);
    expect(isValidDomain('acme.co.uk')).toBe(true);
    expect(isValidDomain('HTTPS://Status.Acme.com')).toBe(true);
  });

  it('rejects values that are not hostnames', () => {
    expect(isValidDomain('localhost')).toBe(false);
    expect(isValidDomain('-bad.example.com')).toBe(false);
    expect(isValidDomain('bad-.example.com')).toBe(false);
    expect(isValidDomain('has space.example.com')).toBe(false);
    expect(isValidDomain('')).toBe(false);
  });
});

describe('isIpAllowed', () => {
  it('matches a plain address', () => {
    expect(isIpAllowed('203.0.113.7', ['203.0.113.7'])).toBe(true);
    expect(isIpAllowed('203.0.113.8', ['203.0.113.7'])).toBe(false);
  });

  it('matches a CIDR range', () => {
    expect(isIpAllowed('203.0.113.42', ['203.0.113.0/24'])).toBe(true);
    expect(isIpAllowed('203.0.114.1', ['203.0.113.0/24'])).toBe(false);
  });

  it('unwraps IPv4-mapped IPv6 addresses seen behind a proxy', () => {
    expect(isIpAllowed('::ffff:203.0.113.7', ['203.0.113.0/24'])).toBe(true);
  });

  it('matches IPv6 ranges', () => {
    expect(isIpAllowed('2001:db8::1', ['2001:db8::/32'])).toBe(true);
  });

  it('denies when the allowlist is empty or missing', () => {
    expect(isIpAllowed('203.0.113.7', [])).toBe(false);
    expect(isIpAllowed('203.0.113.7', null)).toBe(false);
    expect(isIpAllowed(undefined, ['203.0.113.0/24'])).toBe(false);
  });

  it('skips malformed entries but still honours valid ones', () => {
    expect(isIpAllowed('203.0.113.7', ['not-an-ip', '203.0.113.0/24'])).toBe(true);
  });
});

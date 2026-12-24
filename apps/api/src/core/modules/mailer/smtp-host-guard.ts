import { BlockList, isIP } from 'net';
import { lookup } from 'dns/promises';

/** Safe to show to an operator: a code only, never the host or the resolved address. */
export const SMTP_HOST_BLOCKED = 'EHOSTBLOCKED';

const forbidden = new BlockList();
// Loopback, unspecified and link-local (cloud metadata lives on 169.254.169.254).
// RFC1918 stays allowed: an internal relay is the typical self-hosted setup.
// Loopback is deliberately blocked, with no opt-in: a self-hosted relay must be reachable on an
// RFC1918 / Docker-network address (e.g. the compose service name), not on 127.0.0.1 or localhost.
forbidden.addSubnet('127.0.0.0', 8, 'ipv4');
forbidden.addSubnet('0.0.0.0', 8, 'ipv4');
forbidden.addSubnet('169.254.0.0', 16, 'ipv4');
forbidden.addAddress('::', 'ipv6');
forbidden.addAddress('::1', 'ipv6');
forbidden.addSubnet('fe80::', 10, 'ipv6');

const MAPPED_IPV4_PREFIX = '::ffff:';

/** `::ffff:127.0.0.1` and its hex form are the IPv4 address in disguise. */
const unmap = (address: string): string => {
  const lower = address.toLowerCase();
  if (!lower.startsWith(MAPPED_IPV4_PREFIX)) return address;

  const tail = lower.slice(MAPPED_IPV4_PREFIX.length);
  if (isIP(tail) === 4) return tail;

  const hextets = tail.split(':');
  if (hextets.length !== 2 || !hextets.every((part) => /^[0-9a-f]{1,4}$/.test(part))) {
    return address;
  }
  const [high, low] = hextets.map((part) => parseInt(part, 16));
  return [high >> 8, high & 0xff, low >> 8, low & 0xff].join('.');
};

export const isForbiddenSmtpAddress = (address: string): boolean => {
  const normalized = unmap(address);
  const family = isIP(normalized);
  if (family === 0) return true;
  return forbidden.check(normalized, family === 4 ? 'ipv4' : 'ipv6');
};

export type HostLookup = (host: string) => Promise<string[]>;

const resolveAll: HostLookup = async (host) =>
  (await lookup(host, { all: true, verbatim: true })).map((entry) => entry.address);

/**
 * Resolves the host once and returns the address to connect to. Any forbidden answer rejects the
 * host, and the caller connects to the returned IP (not the name), so a second DNS answer cannot
 * redirect the connection afterwards (DNS rebinding).
 */
export const resolveSmtpHost = async (
  host: string,
  resolve: HostLookup = resolveAll
): Promise<string> => {
  const addresses = isIP(host) ? [host] : await resolve(host);
  if (addresses.length === 0 || addresses.some(isForbiddenSmtpAddress)) {
    throw Object.assign(new Error('SMTP host is not allowed'), { code: SMTP_HOST_BLOCKED });
  }
  return addresses[0];
};

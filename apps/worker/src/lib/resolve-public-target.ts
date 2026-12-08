import { BlockList, isIP } from 'net';
import { lookup } from 'dns/promises';

const blockedRanges = new BlockList();

for (const [network, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const) {
  blockedRanges.addSubnet(network, prefix, 'ipv4');
}

for (const [network, prefix] of [
  ['::', 128],
  ['::1', 128],
  ['64:ff9b::', 96],
  ['64:ff9b:1::', 48],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
] as const) {
  blockedRanges.addSubnet(network, prefix, 'ipv6');
}

const MAPPED_IPV4_PREFIX = '::ffff:';

const toIpv4IfMapped = (address: string): string => {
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

export const isBlockedAddress = (address: string): boolean => {
  const normalized = toIpv4IfMapped(address);
  const family = isIP(normalized);
  if (family === 0) return true;
  return blockedRanges.check(normalized, family === 4 ? 'ipv4' : 'ipv6');
};

export class BlockedTargetError extends Error {}

export const resolvePublicTarget = async (host: string, allowPrivate: boolean): Promise<string> => {
  const addresses = isIP(host)
    ? [host]
    : (await lookup(host, { all: true, verbatim: true })).map((entry) => entry.address);

  if (!addresses.length) {
    throw new Error(`Could not resolve ${host}`);
  }

  if (!allowPrivate && addresses.some(isBlockedAddress)) {
    throw new BlockedTargetError(
      `${host} resolves to a private or reserved address, which checks are not allowed to reach`
    );
  }

  return addresses[0];
};

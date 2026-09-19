import { BlockList, isIPv4, isIPv6 } from 'net';

/**
 * Builds a BlockList from allowlist entries. Accepts plain addresses
 * (`203.0.113.7`) and CIDR blocks (`203.0.113.0/24`, `2001:db8::/32`);
 * unparseable entries are skipped rather than failing the whole check.
 */
const buildBlockList = (entries: string[]): BlockList => {
  const list = new BlockList();

  for (const raw of entries) {
    const entry = raw.trim();
    if (!entry) continue;

    const [address, prefix] = entry.split('/');
    const type = isIPv4(address) ? 'ipv4' : isIPv6(address) ? 'ipv6' : null;
    if (!type) continue;

    try {
      if (prefix === undefined) {
        list.addAddress(address, type);
      } else {
        list.addSubnet(address, Number(prefix), type);
      }
    } catch {
      // Malformed prefix — ignore this entry, keep evaluating the rest.
    }
  }

  return list;
};

/**
 * True when `ip` is covered by the allowlist. IPv4-mapped IPv6 addresses
 * (`::ffff:203.0.113.7`, which is what Node reports behind some proxies) are
 * unwrapped so they match plain IPv4 rules.
 */
export const isIpAllowed = (ip: string | undefined, allowlist: string[] | null): boolean => {
  if (!allowlist || allowlist.length === 0) return false;
  if (!ip) return false;

  const normalized = ip.replace(/^::ffff:/i, '');
  const type = isIPv4(normalized) ? 'ipv4' : isIPv6(normalized) ? 'ipv6' : null;
  if (!type) return false;

  return buildBlockList(allowlist).check(normalized, type);
};

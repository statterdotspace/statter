import { getDomain } from 'tldts';

/**
 * Registrable domain from a monitor URL — e.g. `https://api.example.com/health`
 * → `example.com`, `https://x.co.uk` → `x.co.uk`. Returns null when there is no
 * URL or no resolvable domain (raw IPs, localhost, TCP/DNS monitors without url).
 */
export const extractDomain = (url?: string | null): string | null => {
  if (!url) return null;
  return getDomain(url) ?? null;
};

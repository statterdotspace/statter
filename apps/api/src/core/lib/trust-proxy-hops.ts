/** More proxies than this in front of one API is a typo, not a deployment. */
const MAX_TRUST_PROXY_HOPS = 10;

/**
 * `TRUST_PROXY_HOPS`: how many proxies in front of the API may set `X-Forwarded-For` (self-hosted:
 * Caddy, plus your own reverse proxy). Express then takes the client IP that many hops from the
 * right, which is what the rate limits and IP allowlists key on.
 */
export const checkTrustProxyHops = (value: string): string | null =>
  /^\d+$/.test(value) && Number(value) <= MAX_TRUST_PROXY_HOPS
    ? null
    : `must be a whole number from 0 to ${MAX_TRUST_PROXY_HOPS} (the proxies in front of the API)`;

/** Empty = 0 (no proxy trusted). Throws on anything else that is not a valid count. */
export const trustProxyHops = (value: string | undefined = process.env['TRUST_PROXY_HOPS']): number => {
  const trimmed = value?.trim();
  if (!trimmed) return 0;

  const problem = checkTrustProxyHops(trimmed);
  if (problem) throw new Error(`TRUST_PROXY_HOPS ${problem}`);

  return Number(trimmed);
};

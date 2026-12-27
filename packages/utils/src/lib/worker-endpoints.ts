const REGION_PATTERN = /^[a-z][a-z0-9_-]*$/;

const invalid = (entry: string): Error =>
  new Error(`Invalid WORKER_ENDPOINTS entry "${entry}": expected region=http(s)://host:port`);

const parseBaseUrl = (value: string): string | null => {
  // `new URL` accepts an empty "?" or "#", so those are rejected on the raw string.
  if (value.includes('?') || value.includes('#')) return null;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  if (url.username || url.password) return null;

  return `${url.protocol}//${url.host}${url.pathname}`.replace(/\/+$/, '');
};

/**
 * Parses `stockholm=http://worker:4100,new-york=https://probe.example.com` into `{ stockholm, 'new-york' }`.
 * Throws on a malformed entry: a typo must stop the scheduler at start, not silently drop a region.
 */
export const parseWorkerEndpoints = (raw: string | undefined): Record<string, string> => {
  const endpoints: Record<string, string> = {};

  for (const item of (raw ?? '').split(',')) {
    const entry = item.trim();
    if (!entry) continue;

    const separator = entry.indexOf('=');
    if (separator === -1) throw invalid(entry);

    const region = entry.slice(0, separator).trim().toLowerCase();
    const baseUrl = parseBaseUrl(entry.slice(separator + 1).trim());

    if (!REGION_PATTERN.test(region) || baseUrl === null) throw invalid(entry);
    if (region in endpoints) {
      throw new Error(`Invalid WORKER_ENDPOINTS: region "${region}" is listed more than once`);
    }

    endpoints[region] = baseUrl;
  }

  return endpoints;
};

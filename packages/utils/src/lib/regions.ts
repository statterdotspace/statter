export interface MonitorRegionDefinition {
  /** kebab-case slug: the value stored in the database and used in WORKER_REGION / WORKER_ENDPOINTS. */
  id: string;
  /** Data-center city shown to users. */
  city: string;
  country: string;
  /** ISO 3166-1 alpha-2 code. */
  countryCode: string;
  /** Flag emoji, derived from `countryCode`. */
  flag: string;
  continent: 'Europe' | 'North America' | 'Asia';
}

/**
 * The single registry of probe data centers. Adding a city is one new entry
 * here (plus a worker deployed with `WORKER_REGION=<id>`) — nothing else in
 * the repo keeps its own list. Order is the display order.
 */
export const MONITOR_REGIONS = [
  {
    id: 'stockholm',
    city: 'Stockholm',
    country: 'Sweden',
    countryCode: 'SE',
    flag: '🇸🇪',
    continent: 'Europe',
  },
  {
    id: 'london',
    city: 'London',
    country: 'United Kingdom',
    countryCode: 'GB',
    flag: '🇬🇧',
    continent: 'Europe',
  },
  {
    id: 'new-york',
    city: 'New York',
    country: 'United States',
    countryCode: 'US',
    flag: '🇺🇸',
    continent: 'North America',
  },
  {
    id: 'toronto',
    city: 'Toronto',
    country: 'Canada',
    countryCode: 'CA',
    flag: '🇨🇦',
    continent: 'North America',
  },
  {
    id: 'singapore',
    city: 'Singapore',
    country: 'Singapore',
    countryCode: 'SG',
    flag: '🇸🇬',
    continent: 'Asia',
  },
] as const satisfies readonly MonitorRegionDefinition[];

export type MonitorRegionId = (typeof MONITOR_REGIONS)[number]['id'];

/** Ordered list of region ids. */
export const MONITOR_REGION_IDS: readonly MonitorRegionId[] = MONITOR_REGIONS.map(
  (region) => region.id
);

/** Region used where none is given (heartbeats, legacy payloads, the bundled worker). */
export const DEFAULT_MONITOR_REGION: MonitorRegionId = 'stockholm';

export const isMonitorRegion = (value: unknown): value is MonitorRegionId =>
  typeof value === 'string' && (MONITOR_REGION_IDS as readonly string[]).includes(value);

/**
 * Reads `WORKER_REGION`: trimmed, lower-cased, `DEFAULT_MONITOR_REGION` when empty.
 * Throws on an id the registry does not know, so a worker with a stale or mistyped
 * region (`eu`, `Stockhom`) stops at boot instead of refusing every job as foreign.
 */
export const parseWorkerRegion = (raw: string | undefined): MonitorRegionId => {
  const value = (raw ?? '').trim().toLowerCase() || DEFAULT_MONITOR_REGION;

  if (!isMonitorRegion(value)) {
    throw new Error(
      `Invalid WORKER_REGION "${value}": expected one of ${MONITOR_REGION_IDS.join(', ')}`
    );
  }

  return value;
};

export const getMonitorRegion = (id: string): MonitorRegionDefinition | undefined =>
  MONITOR_REGIONS.find((region) => region.id === id);

/** City name, or the raw id for a region that is not in the registry. */
export const getMonitorRegionLabel = (id: string): string => getMonitorRegion(id)?.city ?? id;

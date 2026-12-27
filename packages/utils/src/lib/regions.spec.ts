import { parseWorkerEndpoints } from './worker-endpoints';
import {
  DEFAULT_MONITOR_REGION,
  MONITOR_REGIONS,
  MONITOR_REGION_IDS,
  getMonitorRegionLabel,
  isMonitorRegion,
} from './regions';

describe('monitor region registry', () => {
  it('has unique ids that fit WORKER_ENDPOINTS keys', () => {
    expect(new Set(MONITOR_REGION_IDS).size).toBe(MONITOR_REGIONS.length);

    const raw = MONITOR_REGION_IDS.map((id) => `${id}=http://worker:4100`).join(',');
    expect(Object.keys(parseWorkerEndpoints(raw))).toEqual([...MONITOR_REGION_IDS]);
  });

  it('knows the default region', () => {
    expect(isMonitorRegion(DEFAULT_MONITOR_REGION)).toBe(true);
  });

  it('guards unknown values', () => {
    expect(isMonitorRegion('new-york')).toBe(true);
    expect(isMonitorRegion('eu')).toBe(false);
    expect(isMonitorRegion(undefined)).toBe(false);
  });

  it('labels with the city and falls back to the id', () => {
    expect(getMonitorRegionLabel('new-york')).toBe('New York');
    expect(getMonitorRegionLabel('mars')).toBe('mars');
  });
});

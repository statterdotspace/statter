import { BadRequestException } from '@nestjs/common';
import { MonitorType } from '@statter/database';
import { validateMonitorConfig } from '@/monitor/lib/validate-monitor-config';

describe('validateMonitorConfig', () => {
  it('returns null for HTTPS without a config payload', () => {
    expect(validateMonitorConfig(MonitorType.HTTPS, undefined)).toBeNull();
  });

  it('normalizes an HTTPS keyword config with a default mode', () => {
    expect(validateMonitorConfig(MonitorType.HTTPS, { keyword: 'ok' })).toEqual({
      keyword: 'ok',
      keywordMode: 'contains',
    });
  });

  it('throws BadRequestException for an unknown keyword mode', () => {
    expect(() =>
      validateMonitorConfig(MonitorType.HTTPS, { keyword: 'ok', keywordMode: 'wat' })
    ).toThrow(BadRequestException);
  });
});

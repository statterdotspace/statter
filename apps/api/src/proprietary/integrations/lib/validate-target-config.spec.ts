// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { validateIntegrationTargetConfig } from './validate-target-config';

describe('validateIntegrationTargetConfig', () => {
  it('fills in defaults', () => {
    expect(validateIntegrationTargetConfig(undefined)).toEqual({
      severityMapping: {},
      labels: [],
      syncComments: false,
      onResolve: 'comment',
      reuseOpenIssueForMonitor: true,
      includeErrorDetails: false,
    });
  });

  it('drops fields it does not know', () => {
    const config = validateIntegrationTargetConfig({
      onResolve: 'close',
      severityMapping: { sev1: 'P0' },
      labels: ['incident', 'incident'],
      unknown: true,
    });

    expect(config).toMatchObject({
      onResolve: 'close',
      severityMapping: { sev1: 'P0' },
      labels: ['incident'],
    });
    expect(config).not.toHaveProperty('unknown');
  });

  it.each([
    ['not an object', []],
    ['unknown severity', { severityMapping: { sev9: 'x' } }],
    ['bad onResolve', { onResolve: 'delete' }],
    ['non-boolean flag', { syncComments: 'yes' }],
    ['too many labels', { labels: Array.from({ length: 21 }, (_, i) => `l${i}`) }],
  ])('rejects %s', (_case, input) => {
    expect(() => validateIntegrationTargetConfig(input)).toThrow();
  });
});

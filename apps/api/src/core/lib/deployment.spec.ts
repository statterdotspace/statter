import { parseDeploymentMode } from '@statter/utils';

describe('parseDeploymentMode', () => {
  it('defaults to cloud for unset or empty values', () => {
    expect(parseDeploymentMode(undefined)).toBe('cloud');
    expect(parseDeploymentMode('')).toBe('cloud');
  });

  it('accepts the known modes', () => {
    expect(parseDeploymentMode('cloud')).toBe('cloud');
    expect(parseDeploymentMode('self-hosted')).toBe('self-hosted');
  });

  it('rejects anything else with a clear message', () => {
    expect(() => parseDeploymentMode('selfhosted')).toThrow(/Invalid DEPLOYMENT_MODE "selfhosted"/);
  });
});

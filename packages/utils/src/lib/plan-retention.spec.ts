import { resolveHistoryDays } from './plan-retention';

describe('resolveHistoryDays', () => {
  it('cloud uses the plan days', () => {
    expect(resolveHistoryDays({ mode: 'cloud', edition: 'cloud', planHistoryDays: 90 })).toBe(90);
  });

  it('community is capped at 30', () => {
    expect(resolveHistoryDays({ mode: 'self-hosted', edition: 'community' })).toBe(30);
    expect(
      resolveHistoryDays({ mode: 'self-hosted', edition: 'community', configuredDays: 7 })
    ).toBe(7);
    expect(
      resolveHistoryDays({ mode: 'self-hosted', edition: 'community', configuredDays: 400 })
    ).toBe(30);
  });

  it('enterprise defaults to 365 and clamps to 1..3650', () => {
    expect(resolveHistoryDays({ mode: 'self-hosted', edition: 'enterprise' })).toBe(365);
    expect(
      resolveHistoryDays({ mode: 'self-hosted', edition: 'enterprise', configuredDays: 0 })
    ).toBe(1);
    expect(
      resolveHistoryDays({ mode: 'self-hosted', edition: 'enterprise', configuredDays: 9999 })
    ).toBe(3650);
    expect(
      resolveHistoryDays({ mode: 'self-hosted', edition: 'enterprise', configuredDays: 800 })
    ).toBe(800);
  });
});

import { CheckStatus, MonitorOrm, MonitorRegion, MonitorRegionStateOrm } from '@statter/database';
import { resolveRequiredRegionConfirmations } from '@statter/utils';
import { applyResultToRegionState, evaluateRegionConsensus } from './region-consensus';

const state = (overrides: Partial<MonitorRegionStateOrm>): MonitorRegionStateOrm =>
  ({
    region: MonitorRegion.EU,
    lastStatus: null,
    lastCheckedAt: null,
    lastLatencyMs: null,
    consecutiveFailures: 0,
    consecutiveSuccesses: 0,
    isDown: false,
    firstFailureAt: null,
    ...overrides,
  }) as MonitorRegionStateOrm;

const monitor = (regions: MonitorRegion[]) => ({ regions }) as Pick<MonitorOrm, 'regions'>;

describe('region streaks', () => {
  it('votes down only after the region meets the failure threshold on its own', () => {
    const first = applyResultToRegionState({
      previous: null,
      status: CheckStatus.DOWN,
      checkedAt: new Date('2026-01-01T00:00:00Z'),
      latencyMs: null,
      failureThreshold: 2,
      recoveryThreshold: 2,
    });

    expect(first.consecutiveFailures).toBe(1);
    expect(first.isDown).toBe(false);

    const second = applyResultToRegionState({
      previous: state(first),
      status: CheckStatus.DOWN,
      checkedAt: new Date('2026-01-01T00:01:00Z'),
      latencyMs: null,
      failureThreshold: 2,
      recoveryThreshold: 2,
    });

    expect(second.isDown).toBe(true);
    // The streak keeps the moment it started, so an incident can be backdated.
    expect(second.firstFailureAt).toEqual(new Date('2026-01-01T00:00:00Z'));
  });

  it('keeps voting down until the recovery threshold is met', () => {
    const down = state({ isDown: true, consecutiveFailures: 3 });

    const firstSuccess = applyResultToRegionState({
      previous: down,
      status: CheckStatus.UP,
      checkedAt: new Date(),
      latencyMs: 120,
      failureThreshold: 2,
      recoveryThreshold: 2,
    });
    expect(firstSuccess.isDown).toBe(true);

    const secondSuccess = applyResultToRegionState({
      previous: state(firstSuccess),
      status: CheckStatus.UP,
      checkedAt: new Date(),
      latencyMs: 120,
      failureThreshold: 2,
      recoveryThreshold: 2,
    });
    expect(secondSuccess.isDown).toBe(false);
  });

  it('never declares a region down on a degraded check', () => {
    const degraded = applyResultToRegionState({
      previous: state({ consecutiveFailures: 5 }),
      status: CheckStatus.DEGRADED,
      checkedAt: new Date(),
      latencyMs: 4000,
      failureThreshold: 2,
      recoveryThreshold: 2,
    });

    expect(degraded.isDown).toBe(false);
  });
});

describe('cross-region consensus', () => {
  it('needs a second region before a two-region monitor is considered down', () => {
    const states = [
      state({ region: MonitorRegion.EU, isDown: true }),
      state({ region: MonitorRegion.US, isDown: false }),
    ];

    const required = resolveRequiredRegionConfirmations(null, 2);
    const consensus = evaluateRegionConsensus({
      monitor: monitor([MonitorRegion.EU, MonitorRegion.US]),
      states,
      required,
    });

    expect(required).toBe(2);
    expect(consensus.downRegions).toEqual([MonitorRegion.EU]);
    expect(consensus.isConfirmedDown).toBe(false);

    states[1].isDown = true;
    expect(
      evaluateRegionConsensus({
        monitor: monitor([MonitorRegion.EU, MonitorRegion.US]),
        states,
        required,
      }).isConfirmedDown
    ).toBe(true);
  });

  it('opens on the single region alone when that is all the monitor has', () => {
    const consensus = evaluateRegionConsensus({
      monitor: monitor([MonitorRegion.EU]),
      states: [state({ region: MonitorRegion.EU, isDown: true })],
      required: resolveRequiredRegionConfirmations(null, 1),
    });

    expect(consensus.required).toBe(1);
    expect(consensus.isConfirmedDown).toBe(true);
  });

  it('clamps a policy asking for more confirmations than the monitor has regions', () => {
    const consensus = evaluateRegionConsensus({
      monitor: monitor([MonitorRegion.EU, MonitorRegion.US]),
      states: [
        state({ region: MonitorRegion.EU, isDown: true }),
        state({ region: MonitorRegion.US, isDown: true }),
      ],
      required: resolveRequiredRegionConfirmations(4, 2),
    });

    expect(consensus.required).toBe(2);
    expect(consensus.isConfirmedDown).toBe(true);
  });

  it('ignores the state of a region the monitor no longer watches', () => {
    const consensus = evaluateRegionConsensus({
      monitor: monitor([MonitorRegion.EU]),
      states: [
        state({ region: MonitorRegion.EU, isDown: false }),
        state({ region: MonitorRegion.ASIA, isDown: true }),
      ],
      required: 1,
    });

    expect(consensus.downRegions).toEqual([]);
    expect(consensus.isConfirmedDown).toBe(false);
  });
});

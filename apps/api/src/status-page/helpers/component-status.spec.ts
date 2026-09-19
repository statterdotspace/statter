import {
  CheckStatus,
  ComponentStatus,
  MonitorOrm,
  MonitorStatus,
  StatusPageIncidentImpact,
} from '@statter/database';
import { deriveComponentStatus, impactToStatus, rollUpStatus } from './component-status';

const monitor = (overrides: Partial<MonitorOrm> = {}): MonitorOrm =>
  ({
    status: MonitorStatus.ACTIVE,
    lastCheckAt: new Date(),
    lastStatus: CheckStatus.UP,
    ...overrides,
  }) as MonitorOrm;

describe('deriveComponentStatus', () => {
  it('reports a healthy monitor as operational', () => {
    expect(
      deriveComponentStatus({
        monitor: monitor(),
        isUnderMaintenance: false,
        incidentStatus: ComponentStatus.OPERATIONAL,
      })
    ).toBe(ComponentStatus.OPERATIONAL);
  });

  it('reports a failing monitor as a major outage', () => {
    expect(
      deriveComponentStatus({
        monitor: monitor({ lastStatus: CheckStatus.DOWN }),
        isUnderMaintenance: false,
        incidentStatus: ComponentStatus.OPERATIONAL,
      })
    ).toBe(ComponentStatus.MAJOR_OUTAGE);
  });

  it('shows maintenance instead of an outage while a window is active', () => {
    expect(
      deriveComponentStatus({
        monitor: monitor({ lastStatus: CheckStatus.DOWN }),
        isUnderMaintenance: true,
        incidentStatus: ComponentStatus.MAJOR_OUTAGE,
      })
    ).toBe(ComponentStatus.UNDER_MAINTENANCE);
  });

  it('lets a published incident escalate a monitor that still looks healthy', () => {
    expect(
      deriveComponentStatus({
        monitor: monitor(),
        isUnderMaintenance: false,
        incidentStatus: ComponentStatus.PARTIAL_OUTAGE,
      })
    ).toBe(ComponentStatus.PARTIAL_OUTAGE);
  });

  it('treats a component with no monitor as operational', () => {
    expect(
      deriveComponentStatus({
        monitor: null,
        isUnderMaintenance: false,
        incidentStatus: ComponentStatus.OPERATIONAL,
      })
    ).toBe(ComponentStatus.OPERATIONAL);
  });

  it('reports a paused monitor as unknown rather than down', () => {
    expect(
      deriveComponentStatus({
        monitor: monitor({ status: MonitorStatus.PAUSED }),
        isUnderMaintenance: false,
        incidentStatus: ComponentStatus.OPERATIONAL,
      })
    ).toBe(ComponentStatus.UNKNOWN);
  });

  it('reports a monitor that has never been checked as unknown', () => {
    expect(
      deriveComponentStatus({
        monitor: monitor({ lastCheckAt: null }),
        isUnderMaintenance: false,
        incidentStatus: ComponentStatus.OPERATIONAL,
      })
    ).toBe(ComponentStatus.UNKNOWN);
  });

  it('still escalates an unknown monitor when an incident names it', () => {
    expect(
      deriveComponentStatus({
        monitor: monitor({ status: MonitorStatus.PAUSED }),
        isUnderMaintenance: false,
        incidentStatus: ComponentStatus.MAJOR_OUTAGE,
      })
    ).toBe(ComponentStatus.MAJOR_OUTAGE);
  });
});

describe('rollUpStatus', () => {
  it('returns the worst status among components', () => {
    expect(
      rollUpStatus([
        ComponentStatus.OPERATIONAL,
        ComponentStatus.DEGRADED,
        ComponentStatus.MAJOR_OUTAGE,
      ])
    ).toBe(ComponentStatus.MAJOR_OUTAGE);
  });

  it('ranks maintenance above operational but below any outage', () => {
    expect(
      rollUpStatus([ComponentStatus.OPERATIONAL, ComponentStatus.UNDER_MAINTENANCE])
    ).toBe(ComponentStatus.UNDER_MAINTENANCE);

    expect(
      rollUpStatus([ComponentStatus.UNDER_MAINTENANCE, ComponentStatus.DEGRADED])
    ).toBe(ComponentStatus.DEGRADED);
  });

  it('returns unknown for an empty page', () => {
    expect(rollUpStatus([])).toBe(ComponentStatus.UNKNOWN);
  });

  it('stays unknown when nothing has reported yet', () => {
    expect(rollUpStatus([ComponentStatus.UNKNOWN, ComponentStatus.UNKNOWN])).toBe(
      ComponentStatus.UNKNOWN
    );
  });

  it('lets healthy components outrank a single unknown one', () => {
    expect(rollUpStatus([ComponentStatus.OPERATIONAL, ComponentStatus.UNKNOWN])).toBe(
      ComponentStatus.OPERATIONAL
    );
  });
});

describe('impactToStatus', () => {
  it('maps each impact level onto a component status', () => {
    expect(impactToStatus(StatusPageIncidentImpact.CRITICAL)).toBe(
      ComponentStatus.MAJOR_OUTAGE
    );
    expect(impactToStatus(StatusPageIncidentImpact.MAJOR)).toBe(
      ComponentStatus.PARTIAL_OUTAGE
    );
    expect(impactToStatus(StatusPageIncidentImpact.MINOR)).toBe(ComponentStatus.DEGRADED);
    expect(impactToStatus(StatusPageIncidentImpact.NONE)).toBe(ComponentStatus.OPERATIONAL);
  });
});

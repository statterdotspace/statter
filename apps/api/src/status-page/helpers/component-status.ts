import {
  CheckStatus,
  ComponentStatus,
  MonitorOrm,
  MonitorStatus,
  StatusPageIncidentImpact,
} from '@statter/database';

/**
 * Severity ranking used to fold several signals into one component status.
 * `UNDER_MAINTENANCE` sits above `OPERATIONAL` but below every outage state, so
 * a planned window is visible without ever being reported as an outage.
 */
const SEVERITY: Record<ComponentStatus, number> = {
  [ComponentStatus.UNKNOWN]: 0,
  [ComponentStatus.OPERATIONAL]: 1,
  [ComponentStatus.UNDER_MAINTENANCE]: 2,
  [ComponentStatus.DEGRADED]: 3,
  [ComponentStatus.PARTIAL_OUTAGE]: 4,
  [ComponentStatus.MAJOR_OUTAGE]: 5,
};

/** Returns whichever status a visitor would consider worse. */
export const worstStatus = (a: ComponentStatus, b: ComponentStatus): ComponentStatus =>
  SEVERITY[a] >= SEVERITY[b] ? a : b;

/**
 * Folds a set of component statuses into one headline status.
 *
 * Reduced without an `OPERATIONAL` seed on purpose: a page whose only component
 * has never reported should read "status unknown", not "all systems
 * operational" — while a single unknown component alongside healthy ones is
 * correctly outranked by them.
 */
export const rollUpStatus = (statuses: ComponentStatus[]): ComponentStatus => {
  if (!statuses.length) return ComponentStatus.UNKNOWN;
  return statuses.reduce(worstStatus);
};

/**
 * Overlays a published incident's severity onto a component's own signal.
 * An incident that reports no impact never downgrades the base status — which
 * matters when the base is `UNKNOWN`, since `UNKNOWN` deliberately ranks below
 * `OPERATIONAL` for roll-up purposes.
 */
const escalate = (base: ComponentStatus, incidentStatus: ComponentStatus): ComponentStatus =>
  incidentStatus === ComponentStatus.OPERATIONAL ? base : worstStatus(base, incidentStatus);

/** How a manually published incident's impact maps onto its components. */
export const impactToStatus = (impact: StatusPageIncidentImpact): ComponentStatus => {
  switch (impact) {
    case StatusPageIncidentImpact.CRITICAL:
      return ComponentStatus.MAJOR_OUTAGE;
    case StatusPageIncidentImpact.MAJOR:
      return ComponentStatus.PARTIAL_OUTAGE;
    case StatusPageIncidentImpact.MINOR:
      return ComponentStatus.DEGRADED;
    case StatusPageIncidentImpact.NONE:
    default:
      return ComponentStatus.OPERATIONAL;
  }
};

interface DeriveParams {
  monitor: MonitorOrm | null | undefined;
  /** True when a published maintenance window covers this monitor right now. */
  isUnderMaintenance: boolean;
  /** Worst status implied by unresolved incidents naming this component. */
  incidentStatus: ComponentStatus;
}

/**
 * Resolves the status shown next to a component.
 *
 * Maintenance wins over the monitor's own signal: during an announced window a
 * failing check is expected, and reporting it as an outage would contradict the
 * banner the operator scheduled.
 */
export const deriveComponentStatus = ({
  monitor,
  isUnderMaintenance,
  incidentStatus,
}: DeriveParams): ComponentStatus => {
  if (isUnderMaintenance) {
    return ComponentStatus.UNDER_MAINTENANCE;
  }

  // A component with no monitor is a label the operator maintains by hand, so
  // only manually published incidents can move it off operational.
  if (!monitor) {
    return escalate(ComponentStatus.OPERATIONAL, incidentStatus);
  }

  // Paused, disabled or never-checked monitors have no signal to report.
  if (monitor.status !== MonitorStatus.ACTIVE || !monitor.lastCheckAt) {
    return escalate(ComponentStatus.UNKNOWN, incidentStatus);
  }

  return escalate(monitorCheckToStatus(monitor.lastStatus), incidentStatus);
};

const monitorCheckToStatus = (lastStatus: string | null | undefined): ComponentStatus => {
  switch (lastStatus) {
    case CheckStatus.UP:
      return ComponentStatus.OPERATIONAL;
    case CheckStatus.DEGRADED:
      return ComponentStatus.DEGRADED;
    case CheckStatus.TIMEOUT:
    case CheckStatus.DOWN:
      return ComponentStatus.MAJOR_OUTAGE;
    default:
      return ComponentStatus.UNKNOWN;
  }
};

/** Copy shown in the page's summary banner for the overall rolled-up status. */
export const OVERALL_STATUS_LABEL: Record<ComponentStatus, string> = {
  [ComponentStatus.OPERATIONAL]: 'All systems operational',
  [ComponentStatus.UNDER_MAINTENANCE]: 'Maintenance in progress',
  [ComponentStatus.DEGRADED]: 'Degraded performance',
  [ComponentStatus.PARTIAL_OUTAGE]: 'Partial system outage',
  [ComponentStatus.MAJOR_OUTAGE]: 'Major system outage',
  [ComponentStatus.UNKNOWN]: 'Status unknown',
};

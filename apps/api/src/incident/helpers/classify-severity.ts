import {
  IncidentSeverity,
  IncidentTrigger,
  MonitorEnvironment,
  MonitorOrm,
} from '@statter/database';

/**
 * How loud an incident is allowed to be. Blast radius comes from the
 * environment, and the variant of failure adjusts it: a hard outage in production
 * pages, sustained slowness in production is a notch quieter, and nothing in
 * development is ever a SEV-1.
 */
export const classifyIncidentSeverity = (
  monitor: Pick<MonitorOrm, 'environment'>,
  trigger: IncidentTrigger
): IncidentSeverity => {
  if (monitor.environment === MonitorEnvironment.DEVELOPMENT) {
    return IncidentSeverity.SEV3;
  }

  if (monitor.environment === MonitorEnvironment.STAGING) {
    return trigger === IncidentTrigger.AVAILABILITY
      ? IncidentSeverity.SEV2
      : IncidentSeverity.SEV3;
  }

  // Production.
  switch (trigger) {
    case IncidentTrigger.AVAILABILITY:
      return IncidentSeverity.SEV1;
    case IncidentTrigger.LATENCY:
      return IncidentSeverity.SEV2;
    case IncidentTrigger.SSL:
      return IncidentSeverity.SEV2;
    default:
      return IncidentSeverity.SEV2;
  }
};

/**
 * Certificate expiry escalates as the runway shrinks: the early warnings are a
 * nudge, the last two are a real incident that pages the on-call.
 */
export const classifySslSeverity = (daysRemaining: number): IncidentSeverity => {
  if (daysRemaining <= 1) return IncidentSeverity.SEV1;
  if (daysRemaining <= 7) return IncidentSeverity.SEV2;
  return IncidentSeverity.SEV3;
};

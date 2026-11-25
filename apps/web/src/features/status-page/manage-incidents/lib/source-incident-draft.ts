import type { Incident, IncidentSeverity, IncidentTrigger } from '@/entities/incident';
import type { StatusPageComponent, StatusPageIncidentForm } from '@/entities/status-page';
import type { DateFormatter } from '@/shared/lib/date';

const IMPACT_BY_SEVERITY: Record<IncidentSeverity, StatusPageIncidentForm['impact']> = {
  sev1: 'critical',
  sev2: 'major',
  sev3: 'minor',
};

const TITLE_BY_TRIGGER: Record<IncidentTrigger, (monitorName: string) => string> = {
  availability: (monitorName) => `${monitorName} is unavailable`,
  latency: (monitorName) => `${monitorName} is responding slowly`,
  ssl: (monitorName) => `${monitorName} has a certificate problem`,
};

const SYMPTOM_BY_TRIGGER: Record<IncidentTrigger, string> = {
  availability: 'failed availability checks',
  latency: 'response times above its latency budget',
  ssl: 'a problem with its TLS certificate',
};

const formatDuration = (startedAt: string, resolvedAt: string) => {
  const minutes = Math.max(
    1,
    Math.round((new Date(resolvedAt).getTime() - new Date(startedAt).getTime()) / 60000)
  );

  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'}`;

  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} hour${hours === 1 ? '' : 's'}` : `${hours}h ${rest}m`;
};

const buildBody = (incident: Incident, formatter: DateFormatter) => {
  const symptom = SYMPTOM_BY_TRIGGER[incident.trigger];
  const started = `${formatter.dateTime(incident.startedAt)} (${formatter.timezone})`;

  if (incident.resolvedAt) {
    return [
      `${incident.monitor.name} reported ${symptom} starting ${started}.`,
      `Service recovered after ${formatDuration(incident.startedAt, incident.resolvedAt)}.`,
      'Everything is operating normally again. We will follow up if there is more to share.',
    ].join(' ');
  }

  return [
    `We are investigating ${symptom} on ${incident.monitor.name}, first detected ${started}.`,
    'We will post an update as soon as we know more.',
  ].join(' ');
};

interface DraftParams {
  incident: Incident;
  components: StatusPageComponent[];
  formatter: DateFormatter;
}

export const buildStatusPageIncidentDraft = ({
  incident,
  components,
  formatter,
}: DraftParams): StatusPageIncidentForm => ({
  title: TITLE_BY_TRIGGER[incident.trigger](incident.monitor.name),
  status: incident.resolvedAt ? 'resolved' : 'investigating',
  impact: IMPACT_BY_SEVERITY[incident.severity],
  componentIds: components
    .filter((component) => component.monitorId === incident.monitorId)
    .map((component) => component.id),
  body: buildBody(incident, formatter),
  notifySubscribers: true,
});

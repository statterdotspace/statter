// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { IncidentOrm, IncidentSeverity } from '@statter/database';
import { removeTrailingSlashes } from '@statter/utils';

export const buildIncidentMarker = (incidentId: string): string => `statter-incident:${incidentId}`;

export interface RenderIssueParams {
  incident: Pick<
    IncidentOrm,
    'id' | 'severity' | 'trigger' | 'cause' | 'summary' | 'startedAt' | 'affectedRegions'
  >;
  monitorName: string;
  environment: string;
  tags: string[];
  regions: string[];
  incidentUrl: string;
  includeErrorDetails: boolean;
}

export interface RenderedIssue {
  title: string;
  body: string;
}

const MAX_TITLE_LENGTH = 250;

export const formatSeverity = (severity: IncidentSeverity): string => severity.toUpperCase();

const ZERO_WIDTH_SPACE = '\u200b';

export const neutralizeReferences = (value: string): string =>
  value
    .replace(/@(?=[A-Za-z0-9_-])/g, `@${ZERO_WIDTH_SPACE}`)
    .replace(/[#!&](?=\d)/g, (match) => `${match}${ZERO_WIDTH_SPACE}`)
    .replace(/^([ \t]*)\/(?=[A-Za-z])/gm, `$1/${ZERO_WIDTH_SPACE}`)
    .replace(/\bGH-(?=\d)/gi, (match) => `${match.slice(0, 2)}${ZERO_WIDTH_SPACE}-`);

const cell = (value: string): string =>
  neutralizeReferences(
    value
      .replace(/[\r\n]+/g, ' ')
      .replace(/\|/g, '\\|')
      .replace(/<!--|-->/g, '')
      .trim()
  ) || '—';

const text = (value: string): string => neutralizeReferences(value.replace(/<!--|-->/g, '').trim());

export const renderIssue = (params: RenderIssueParams): RenderedIssue => {
  const { incident } = params;
  const title = `[${formatSeverity(incident.severity)}] ${cell(params.monitorName)} is ${incident.cause}`;

  const lines = [
    `**${cell(params.monitorName)}** is ${incident.cause}.`,
    '',
    params.includeErrorDetails && incident.summary ? `> ${cell(incident.summary)}` : null,
    params.includeErrorDetails && incident.summary ? '' : null,
    '| | |',
    '|---|---|',
    `| Severity | ${formatSeverity(incident.severity)} |`,
    `| Trigger | ${cell(incident.trigger)} |`,
    `| Regions | ${cell(params.regions.join(', '))} |`,
    `| Environment | ${cell(params.environment)} |`,
    `| Tags | ${cell(params.tags.join(', '))} |`,
    `| Started | ${incident.startedAt.toISOString()} |`,
    '',
    `[Open the incident in Statter](${params.incidentUrl})`,
    '',
    `<!-- ${buildIncidentMarker(incident.id)} -->`,
  ].filter((line): line is string => line !== null);

  return { title: title.slice(0, MAX_TITLE_LENGTH), body: lines.join('\n') };
};

export const renderTimelineComment = (params: {
  actorName: string | null;
  message: string;
  incidentUrl: string;
}): string => {
  const by = params.actorName ? ` by **${cell(params.actorName)}**` : '';
  return `Statter update${by}:\n\n${text(params.message)}\n\n[Open the incident](${params.incidentUrl})`;
};

export const renderResolvedComment = (params: {
  durationSeconds: number | null;
  incidentUrl: string;
}): string => {
  const after =
    params.durationSeconds !== null ? ` after ${formatDuration(params.durationSeconds)}` : '';
  return `✅ Resolved in Statter${after}.\n\n[Open the incident](${params.incidentUrl})`;
};

export const renderReopenedComment = (params: {
  incident: Pick<IncidentOrm, 'severity' | 'cause' | 'startedAt'>;
  monitorName: string;
  incidentUrl: string;
}): string =>
  `🔁 [${formatSeverity(params.incident.severity)}] ${cell(params.monitorName)} is ${params.incident.cause} again (since ${params.incident.startedAt.toISOString()}).\n\n[Open the new incident](${params.incidentUrl})`;

export const formatDuration = (totalSeconds: number): string => {
  const seconds = Math.max(0, Math.round(totalSeconds));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ${minutes % 60}m`;
  return `${Math.floor(hours / 24)}d ${hours % 24}h`;
};

export const buildIncidentUrl = (
  frontendUrl: string,
  workspaceSlug: string,
  monitorId: string,
  incidentId: string
): string =>
  `${removeTrailingSlashes(frontendUrl)}/${workspaceSlug}/monitors/${monitorId}/incidents/${incidentId}`;

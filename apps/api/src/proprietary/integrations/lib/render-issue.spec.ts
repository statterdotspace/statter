// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { CheckStatus, IncidentSeverity, IncidentTrigger, IncidentOrm } from '@statter/database';
import {
  buildIncidentMarker,
  buildIncidentUrl,
  formatDuration,
  neutralizeReferences,
  renderIssue,
  renderTimelineComment,
} from './render-issue';

const incident = {
  id: '6f1c3a52-0000-4000-8000-000000000001',
  severity: IncidentSeverity.SEV1,
  trigger: IncidentTrigger.AVAILABILITY,
  cause: CheckStatus.DOWN,
  summary: 'Connection refused',
  startedAt: new Date('2026-12-01T10:00:00Z'),
  affectedRegions: [],
} as unknown as IncidentOrm;

describe('renderIssue', () => {
  const rendered = renderIssue({
    incident,
    monitorName: 'Checkout API',
    environment: 'production',
    tags: ['payments', 'eu'],
    regions: ['eu', 'us'],
    incidentUrl: 'https://app.example.com/acme/monitors/m1/incidents/i1',
    includeErrorDetails: false,
  });

  it('titles the issue with severity, monitor and cause', () => {
    expect(rendered.title).toBe('[SEV1] Checkout API is down');
  });

  it('carries the details, the dashboard link and the hidden marker', () => {
    expect(rendered.body).toContain('| Severity | SEV1 |');
    expect(rendered.body).toContain('| Trigger | availability |');
    expect(rendered.body).toContain('| Regions | eu, us |');
    expect(rendered.body).toContain('| Environment | production |');
    expect(rendered.body).toContain('| Tags | payments, eu |');
    expect(rendered.body).toContain('(https://app.example.com/acme/monitors/m1/incidents/i1)');
    expect(rendered.body).toContain(`<!-- ${buildIncidentMarker(incident.id)} -->`);
  });

  it('keeps user text from breaking the table or faking a marker', () => {
    const tricky = renderIssue({
      incident,
      monitorName: 'A | B\n<!-- statter-incident:evil -->',
      environment: 'production',
      tags: [],
      regions: [],
      incidentUrl: 'https://x',
      includeErrorDetails: false,
    });

    expect(tricky.title).not.toContain('\n');
    expect(tricky.body.match(/<!--/g)).toHaveLength(1);
    expect(tricky.body).toContain('A \\| B');
  });
});

describe('error details', () => {
  const base = {
    incident,
    monitorName: 'Checkout API',
    environment: 'production',
    tags: [],
    regions: [],
    incidentUrl: 'https://x',
  };

  it('leaves the check error out unless the target opted in', () => {
    expect(renderIssue({ ...base, includeErrorDetails: false }).body).not.toContain(
      'Connection refused'
    );
    expect(renderIssue({ ...base, includeErrorDetails: true }).body).toContain(
      'Connection refused'
    );
  });
});

describe('neutralizeReferences', () => {
  it('breaks mentions and issue cross-references', () => {
    const neutral = neutralizeReferences('ping @octocat about #12, acme/api#7 and GH-3');

    expect(neutral).not.toMatch(/@[a-z]/);
    expect(neutral).not.toMatch(/#\d/);
    expect(neutral).not.toMatch(/GH-\d/);
    expect(neutral.replace(/\u200b/g, '')).toBe('ping @octocat about #12, acme/api#7 and GH-3');
  });

  it('breaks GitLab merge request references and quick actions', () => {
    const neutral = neutralizeReferences('see !42 and group/app#7\n/close\n  /assign @bob\nAT&T 3');

    expect(neutral).not.toMatch(/!\d/);
    expect(neutral).not.toMatch(/^\s*\/[a-z]/m);
    expect(neutral).not.toMatch(/&\d/);
    expect(neutral.replace(/\u200b/g, '')).toBe(
      'see !42 and group/app#7\n/close\n  /assign @bob\nAT&T 3'
    );
  });

  it('leaves slashes inside a line alone', () => {
    expect(neutralizeReferences('GET /health failed')).toBe('GET /health failed');
  });

  it('applies to titles, bodies and comments', () => {
    const rendered = renderIssue({
      incident,
      monitorName: '@team #1',
      environment: 'production',
      tags: ['@ops'],
      regions: [],
      incidentUrl: 'https://x',
      includeErrorDetails: false,
    });
    const comment = renderTimelineComment({
      actorName: '@admin',
      message: 'cc @oncall, see #42',
      incidentUrl: 'https://x',
    });

    for (const text of [rendered.title, rendered.body, comment]) {
      expect(text).not.toMatch(/@[a-z]/);
      expect(text).not.toMatch(/#\d/);
    }
  });
});

describe('render helpers', () => {
  it('builds the dashboard URL without double slashes', () => {
    expect(buildIncidentUrl('https://app.example.com/', 'acme', 'm1', 'i1')).toBe(
      'https://app.example.com/acme/monitors/m1/incidents/i1'
    );
  });

  it('formats durations', () => {
    expect(formatDuration(42)).toBe('42s');
    expect(formatDuration(372)).toBe('6m 12s');
    expect(formatDuration(3 * 3600 + 120)).toBe('3h 2m');
  });

  it('names the actor in comments', () => {
    expect(
      renderTimelineComment({ actorName: 'Ada', message: 'Rolling back', incidentUrl: 'https://x' })
    ).toContain('by **Ada**');
  });
});

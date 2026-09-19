import { PublicIncident, StatusPageSnapshot } from '../types';

const escapeXml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

/** Latest statement on an incident, which is what a feed reader should show. */
const latestBody = (incident: PublicIncident): string =>
  incident.updates[0]?.body ?? incident.title;

const toItem = (incident: PublicIncident, pageUrl: string): string => {
  const link = `${pageUrl}/incidents/${incident.id}`;
  const pubDate = (incident.updates[0]?.createdAt ?? incident.startedAt).toUTCString();
  const title = `[${incident.status}] ${incident.title}`;

  // The full timeline goes in the description so the feed carries the whole
  // story, not just the newest line.
  const timeline = incident.updates
    .map(
      (update) =>
        `${update.createdAt.toUTCString()} — ${update.status.toUpperCase()}: ${update.body}`
    )
    .join('\n\n');

  return [
    '    <item>',
    `      <title>${escapeXml(title)}</title>`,
    `      <link>${escapeXml(link)}</link>`,
    `      <guid isPermaLink="false">${escapeXml(incident.id)}</guid>`,
    `      <pubDate>${pubDate}</pubDate>`,
    `      <description>${escapeXml(timeline || latestBody(incident))}</description>`,
    '    </item>',
  ].join('\n');
};

/**
 * RSS 2.0 feed of a page's incidents, newest first. Active incidents come
 * before resolved history so a reader polling the feed sees ongoing problems at
 * the top.
 */
export const buildRssFeed = (snapshot: StatusPageSnapshot): string => {
  const { page } = snapshot;
  const incidents = [...snapshot.activeIncidents, ...snapshot.incidentHistory];

  const items = incidents.map((incident) => toItem(incident, page.url)).join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXml(page.name)} status</title>`,
    `    <link>${escapeXml(page.url)}</link>`,
    `    <description>${escapeXml(page.description ?? `Incident history for ${page.name}`)}</description>`,
    '    <language>en</language>',
    `    <lastBuildDate>${snapshot.updatedAt.toUTCString()}</lastBuildDate>`,
    `    <atom:link href="${escapeXml(`${page.url}/feed.rss`)}" rel="self" type="application/rss+xml" />`,
    items,
    '  </channel>',
    '</rss>',
  ]
    .filter(Boolean)
    .join('\n');
};

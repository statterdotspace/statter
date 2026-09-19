import { ComponentStatus } from '@statter/database';

const BADGE_COLOR: Record<ComponentStatus, string> = {
  [ComponentStatus.OPERATIONAL]: '#10b981',
  [ComponentStatus.UNDER_MAINTENANCE]: '#3b82f6',
  [ComponentStatus.DEGRADED]: '#f59e0b',
  [ComponentStatus.PARTIAL_OUTAGE]: '#f97316',
  [ComponentStatus.MAJOR_OUTAGE]: '#ef4444',
  [ComponentStatus.UNKNOWN]: '#9ca3af',
};

const BADGE_LABEL: Record<ComponentStatus, string> = {
  [ComponentStatus.OPERATIONAL]: 'operational',
  [ComponentStatus.UNDER_MAINTENANCE]: 'maintenance',
  [ComponentStatus.DEGRADED]: 'degraded',
  [ComponentStatus.PARTIAL_OUTAGE]: 'partial outage',
  [ComponentStatus.MAJOR_OUTAGE]: 'major outage',
  [ComponentStatus.UNKNOWN]: 'unknown',
};

const escapeXml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Rough advance width for 11px DejaVu Sans, the shields.io convention. */
const textWidth = (text: string): number => Math.round(text.length * 6.2) + 10;

/**
 * Self-contained SVG badge, shaped like the shields.io badges people already
 * embed in READMEs. No external references so it renders anywhere.
 */
export const buildStatusBadge = (label: string, status: ComponentStatus): string => {
  const value = BADGE_LABEL[status];
  const color = BADGE_COLOR[status];

  const labelWidth = textWidth(label);
  const valueWidth = textWidth(value);
  const total = labelWidth + valueWidth;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="20" role="img" aria-label="${escapeXml(label)}: ${escapeXml(value)}">
  <title>${escapeXml(label)}: ${escapeXml(value)}</title>
  <linearGradient id="s" x2="0" y2="100%">
    <stop offset="0" stop-color="#bbb" stop-opacity=".1"/>
    <stop offset="1" stop-opacity=".1"/>
  </linearGradient>
  <clipPath id="r"><rect width="${total}" height="20" rx="3" fill="#fff"/></clipPath>
  <g clip-path="url(#r)">
    <rect width="${labelWidth}" height="20" fill="#555"/>
    <rect x="${labelWidth}" width="${valueWidth}" height="20" fill="${color}"/>
    <rect width="${total}" height="20" fill="url(#s)"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11">
    <text x="${labelWidth / 2}" y="15" fill="#010101" fill-opacity=".3">${escapeXml(label)}</text>
    <text x="${labelWidth / 2}" y="14">${escapeXml(label)}</text>
    <text x="${labelWidth + valueWidth / 2}" y="15" fill="#010101" fill-opacity=".3">${escapeXml(value)}</text>
    <text x="${labelWidth + valueWidth / 2}" y="14">${escapeXml(value)}</text>
  </g>
</svg>`;
};

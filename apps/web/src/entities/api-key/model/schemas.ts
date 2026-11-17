import { z } from 'zod';
import type { ApiKeyScope } from './types';

interface ScopeOption {
  value: ApiKeyScope;
  label: string;
  hint: string;
}

/** Declaration order is the order the scope picker renders them in. */
export const API_KEY_SCOPES: readonly ScopeOption[] = [
  {
    value: 'monitors:read',
    label: 'Read monitors',
    hint: 'List monitors and their state',
  },
  {
    value: 'monitors:write',
    label: 'Manage monitors',
    hint: 'Create, edit and delete monitors',
  },
  {
    value: 'checks:read',
    label: 'Read checks',
    hint: 'Raw check results and history',
  },
  {
    value: 'heartbeats:write',
    label: 'Send heartbeats',
    hint: 'Ping heartbeats from cron jobs',
  },
  {
    value: 'incidents:read',
    label: 'Read incidents',
    hint: 'Incidents and their timeline',
  },
  {
    value: 'incidents:write',
    label: 'Manage incidents',
    hint: 'Acknowledge and resolve incidents',
  },
  {
    value: 'analytics:read',
    label: 'Read analytics',
    hint: 'SLO, latency and availability',
  },
  {
    value: 'status_pages:read',
    label: 'Read status pages',
    hint: 'Pages, components and subscribers',
  },
  {
    value: 'status_pages:write',
    label: 'Manage status pages',
    hint: 'Publish incidents, edit pages',
  },
  {
    value: 'notifications:read',
    label: 'Read notifications',
    hint: 'Channels, rules and rotations',
  },
  {
    value: 'notifications:write',
    label: 'Manage notifications',
    hint: 'Configure channels, rules, rotations',
  },
] as const;

export const API_KEY_SCOPE_VALUES = API_KEY_SCOPES.map((scope) => scope.value) as [
  ApiKeyScope,
  ...ApiKeyScope[],
];

const READ_SCOPES = API_KEY_SCOPES.filter((scope) => scope.value.endsWith(':read')).map(
  (scope) => scope.value
);

export const API_KEY_SCOPE_PRESETS = [
  {
    id: 'cli',
    label: 'CLI & CI',
    description: 'Full read and write access — monitoring as code from a pipeline.',
    scopes: API_KEY_SCOPE_VALUES,
  },
  {
    id: 'webhook',
    label: 'Inbound webhook',
    description: 'Let another system open and resolve incidents.',
    scopes: ['monitors:read', 'incidents:read', 'incidents:write'] as ApiKeyScope[],
  },
  {
    id: 'heartbeat',
    label: 'Heartbeat',
    description: 'Only enough to ping a heartbeat monitor from a cron job.',
    scopes: ['heartbeats:write'] as ApiKeyScope[],
  },
  {
    id: 'readonly',
    label: 'Read-only',
    description: 'Dashboards and exports that must never change anything.',
    scopes: READ_SCOPES,
  },
] as const;

export const API_KEY_EXPIRY_OPTIONS = [
  { value: 'never', label: 'No expiry', days: null },
  { value: '30', label: '30 days', days: 30 },
  { value: '90', label: '90 days', days: 90 },
  { value: '365', label: '1 year', days: 365 },
] as const;

export type ApiKeyExpiryValue = (typeof API_KEY_EXPIRY_OPTIONS)[number]['value'];

const EXPIRY_VALUES = API_KEY_EXPIRY_OPTIONS.map((option) => option.value) as [
  ApiKeyExpiryValue,
  ...ApiKeyExpiryValue[],
];

export const createApiKeySchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  scopes: z.array(z.enum(API_KEY_SCOPE_VALUES)).min(1, 'Pick at least one scope'),
  expiry: z.enum(EXPIRY_VALUES),
});

export const updateApiKeySchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  scopes: z.array(z.enum(API_KEY_SCOPE_VALUES)).min(1, 'Pick at least one scope'),
});

export type CreateApiKeyForm = z.infer<typeof createApiKeySchema>;
export type UpdateApiKeyForm = z.infer<typeof updateApiKeySchema>;

export const expiryDays = (value: ApiKeyExpiryValue): number | null =>
  API_KEY_EXPIRY_OPTIONS.find((option) => option.value === value)?.days ?? null;

export const maskApiKey = (prefix: string, last4: string): string => `${prefix}…${last4}`;

const SCOPE_LABELS = new Map(API_KEY_SCOPES.map((scope) => [scope.value, scope.label]));

export const scopeLabel = (scope: ApiKeyScope): string => SCOPE_LABELS.get(scope) ?? scope;

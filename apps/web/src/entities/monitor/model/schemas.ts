import { MONITOR_REGION_IDS, isMonitorRegion, type MonitorRegionId } from '@statter/utils';
import { z } from 'zod';

const regionSchema = z.custom<MonitorRegionId>(isMonitorRegion, 'Unknown region');
const MAX_REGIONS = MONITOR_REGION_IDS.length;

const MONITOR_TYPES = [
  'http',
  'https',
  'tcp',
  'ping',
  'dns',
  'ssl',
  'heartbeat',
  'postgres',
  'mysql',
  'mongodb',
  'redis',
] as const;
const DNS_RECORD_TYPES = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS'] as const;

const configSchema = z
  .object({
    host: z.string().optional(),
    port: z.number().int().min(1).max(65535).optional(),
    hostname: z.string().optional(),
    recordType: z.enum(DNS_RECORD_TYPES).optional(),
    expectedValue: z.string().optional(),
    warnDays: z.number().int().min(1).optional(),
    // Ping
    packets: z.number().int().min(1).max(10).optional(),
    packetLossThresholdPct: z.number().int().min(0).max(99).optional(),
    // Heartbeat
    expectedPeriodSeconds: z.number().int().min(10).max(2592000).optional(),
    cronExpression: z.string().max(120).optional(),
    gracePeriodSeconds: z.number().int().min(0).max(604800).optional(),
    pingToken: z.string().optional(),
    username: z.string().max(255).optional(),
    password: z.string().max(1024).nullable().optional(),
    database: z.string().max(255).optional(),
    authSource: z.string().max(255).optional(),
    db: z.number().int().min(0).max(15).optional(),
    tls: z.boolean().optional(),
    tlsSkipVerify: z.boolean().optional(),
  })
  .passthrough()
  .optional();

const validatePerTypeFields = (
  data: {
    type: (typeof MONITOR_TYPES)[number];
    url?: string;
    config?: Record<string, unknown>;
  },
  ctx: z.RefinementCtx
) => {
  switch (data.type) {
    case 'http':
    case 'https': {
      if (!data.url || data.url.trim().length === 0) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['url'], message: 'URL is required' });
        return;
      }
      try {
        new URL(data.url);
      } catch {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['url'], message: 'Enter a valid URL' });
      }
      return;
    }
    case 'tcp': {
      if (!data.config?.host) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['config', 'host'],
          message: 'Host is required',
        });
      }
      if (!data.config?.port) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['config', 'port'],
          message: 'Port is required',
        });
      }
      return;
    }
    case 'postgres':
    case 'mysql':
    case 'mongodb':
    case 'redis': {
      if (!data.config?.host) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['config', 'host'],
          message: 'Host is required',
        });
      }
      if (!data.config?.port) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['config', 'port'],
          message: 'Port is required',
        });
      }
      if (data.type === 'postgres' && !data.config?.database) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['config', 'database'],
          message: 'Database is required',
        });
      }
      return;
    }
    case 'dns': {
      if (!data.config?.hostname) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['config', 'hostname'],
          message: 'Hostname is required',
        });
      }
      if (!data.config?.recordType) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['config', 'recordType'],
          message: 'Record type is required',
        });
      }
      return;
    }
    case 'ssl': {
      if (!data.config?.host) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['config', 'host'],
          message: 'Host is required',
        });
      }
      return;
    }
    case 'ping': {
      if (!data.config?.host) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['config', 'host'],
          message: 'Host is required',
        });
      }
      return;
    }
    case 'heartbeat': {
      const period = data.config?.expectedPeriodSeconds;
      const cron = data.config?.cronExpression;
      const hasPeriod = typeof period === 'number';
      const hasCron = typeof cron === 'string' && cron.trim().length > 0;
      if (hasPeriod === hasCron) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['config', 'expectedPeriodSeconds'],
          message: 'Set either an expected period or a cron expression',
        });
      }
      return;
    }
  }
};

export const monitorListSchema = z.object({
  page: z.number().int().min(1).default(1),
  perPage: z.number().int().min(1).max(100).default(10),
  tagId: z.string().uuid().optional(),
  search: z.string().max(255).optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'name', 'lastCheckAt']).default('createdAt'),
  sortOrder: z.enum(['ASC', 'DESC']).default('DESC'),
  status: z.enum(['active', 'paused', 'disabled']).optional(),
  type: z.enum(MONITOR_TYPES).optional(),
  region: regionSchema.optional(),
});

/**
 * A latency budget is only meaningful when it is armed, so the whole object is
 * nullable rather than each field being optional.
 */
export const latencyBudgetSchema = z
  .object({
    enabled: z.boolean(),
    percentile: z.union([
      z.literal(50),
      z.literal(75),
      z.literal(90),
      z.literal(95),
      z.literal(99),
    ]),
    thresholdMs: z.number().int().min(1).max(120000),
    forConsecutiveChecks: z.number().int().min(1).max(20),
  })
  .nullable();

const environmentSchema = z.enum(['production', 'staging', 'development']);
const tagsSchema = z.array(z.string().max(64));

export const createMonitorSchema = z
  .object({
    name: z.string().min(1).max(255),
    description: z.string().max(5000).optional(),
    url: z.string().max(2048).optional(),
    parentId: z.string().uuid().nullable().optional(),
    type: z.enum(MONITOR_TYPES),
    regions: z.array(regionSchema).min(1, 'Pick at least one region').max(MAX_REGIONS),
    intervalSeconds: z.number().int().min(10).max(86400).default(60),
    failureThreshold: z.number().int().min(2).max(5).default(3),
    recoveryThreshold: z.number().int().min(2).max(5).default(3),
    timeoutMs: z.number().int().min(100).max(120000).default(10000),
    expectedStatus: z.number().int().min(100).max(599).optional(),
    status: z.enum(['active', 'paused', 'disabled']).default('active'),
    sloTargetPct: z.number().min(0).max(100).default(99.9),
    environment: environmentSchema.default('production'),
    tags: tagsSchema.default([]),
    latencyBudget: latencyBudgetSchema.default(null),
    config: configSchema,
  })
  .superRefine(validatePerTypeFields);

export const updateMonitorSchema = z
  .object({
    name: z.string().min(1).max(255).optional(),
    description: z.string().max(5000).optional(),
    url: z.string().max(2048).optional(),
    parentId: z.string().uuid().nullable().optional(),
    type: z.enum(MONITOR_TYPES).optional(),
    regions: z.array(regionSchema).min(1, 'Pick at least one region').max(MAX_REGIONS).optional(),
    intervalSeconds: z.number().int().min(10).max(86400).optional(),
    failureThreshold: z.number().int().min(2).max(5).optional(),
    recoveryThreshold: z.number().int().min(2).max(5).optional(),
    timeoutMs: z.number().int().min(100).max(120000).optional(),
    expectedStatus: z.number().int().min(100).max(599).optional(),
    status: z.enum(['active', 'paused', 'disabled']).optional(),
    sloTargetPct: z.number().min(0).max(100).optional(),
    environment: environmentSchema.optional(),
    tags: tagsSchema.optional(),
    latencyBudget: latencyBudgetSchema.optional(),
    config: configSchema,
  })
  .superRefine((data, ctx) => {
    if (data.type) {
      validatePerTypeFields({ type: data.type, url: data.url, config: data.config }, ctx);
    }
  });

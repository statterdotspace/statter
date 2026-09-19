import { z } from 'zod';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HEX_COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

export const createStatusPageSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  slug: z
    .string()
    .min(3, 'At least 3 characters')
    .max(63)
    .regex(SLUG_PATTERN, 'Lowercase letters, numbers and single hyphens only')
    .optional()
    .or(z.literal('')),
  headline: z.string().max(255).optional(),
  description: z.string().max(5000).optional(),
});

export type CreateStatusPageForm = z.infer<typeof createStatusPageSchema>;

export const statusPageGeneralSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  slug: z
    .string()
    .min(3, 'At least 3 characters')
    .max(63)
    .regex(SLUG_PATTERN, 'Lowercase letters, numbers and single hyphens only'),
  headline: z.string().max(255).optional(),
  description: z.string().max(5000).optional(),
  supportUrl: z.string().url('Enter a full URL').optional().or(z.literal('')),
  contactEmail: z.string().email('Enter a valid email').optional().or(z.literal('')),
  timezone: z.string().min(1).max(64),
  historyDays: z.number().int().min(1).max(3650),
  showUptimePct: z.boolean(),
  showLatencyChart: z.boolean(),
});

export type StatusPageGeneralForm = z.infer<typeof statusPageGeneralSchema>;

export const statusPageBrandingSchema = z.object({
  logoUrl: z.string().url('Enter a full URL').optional().or(z.literal('')),
  faviconUrl: z.string().url('Enter a full URL').optional().or(z.literal('')),
  brandColor: z
    .string()
    .regex(HEX_COLOR_PATTERN, 'Use a hex colour like #2563eb')
    .optional()
    .or(z.literal('')),
  accentColor: z
    .string()
    .regex(HEX_COLOR_PATTERN, 'Use a hex colour like #10b981')
    .optional()
    .or(z.literal('')),
  layout: z.enum(['simple', 'cards', 'compact']),
  defaultTheme: z.enum(['light', 'dark', 'system']),
  themeToggleEnabled: z.boolean(),
  customCss: z.string().max(20000).optional(),
  hideBranding: z.boolean(),
});

export type StatusPageBrandingForm = z.infer<typeof statusPageBrandingSchema>;

export const statusPageAccessSchema = z
  .object({
    visibility: z.enum(['public', 'password', 'ip_restricted']),
    password: z.string().max(128).optional(),
    // Newline-separated in the textarea; split before sending.
    ipAllowlist: z.string().max(4000).optional(),
    hasPassword: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (data.visibility === 'password' && !data.hasPassword && !data.password) {
      ctx.addIssue({
        code: 'custom',
        path: ['password'],
        message: 'Set a password to protect this page',
      });
    }

    if (data.visibility === 'password' && data.password && data.password.length < 6) {
      ctx.addIssue({
        code: 'custom',
        path: ['password'],
        message: 'At least 6 characters',
      });
    }

    if (data.visibility === 'ip_restricted' && !data.ipAllowlist?.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['ipAllowlist'],
        message: 'Add at least one IP address or CIDR range',
      });
    }
  });

export type StatusPageAccessForm = z.infer<typeof statusPageAccessSchema>;

export const statusPageComponentSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  description: z.string().max(2000).optional(),
  monitorId: z.string().uuid().optional().or(z.literal('')),
  groupId: z.string().uuid().optional().or(z.literal('')),
  showUptime: z.boolean(),
  isVisible: z.boolean(),
});

export type StatusPageComponentForm = z.infer<typeof statusPageComponentSchema>;

export const statusPageGroupSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  description: z.string().max(2000).optional(),
  collapsedByDefault: z.boolean(),
});

export type StatusPageGroupForm = z.infer<typeof statusPageGroupSchema>;

export const statusPageIncidentSchema = z.object({
  title: z.string().min(1, 'Title is required').max(255),
  status: z.enum(['investigating', 'identified', 'monitoring', 'resolved']),
  impact: z.enum(['none', 'minor', 'major', 'critical']),
  componentIds: z.array(z.string().uuid()),
  body: z.string().min(1, 'Write what customers should know').max(10000),
  notifySubscribers: z.boolean(),
});

export type StatusPageIncidentForm = z.infer<typeof statusPageIncidentSchema>;

export const incidentUpdateSchema = z.object({
  status: z.enum(['investigating', 'identified', 'monitoring', 'resolved']),
  body: z.string().min(1, 'Write an update').max(10000),
  notifySubscribers: z.boolean(),
});

export type IncidentUpdateForm = z.infer<typeof incidentUpdateSchema>;

export const customDomainSchema = z.object({
  customDomain: z
    .string()
    .min(4, 'Enter a domain')
    .max(253)
    .regex(
      /^(?!-)[a-zA-Z0-9-]{1,63}(?<!-)(\.(?!-)[a-zA-Z0-9-]{1,63}(?<!-))+$/,
      'Enter a hostname like status.example.com'
    ),
});

export type CustomDomainForm = z.infer<typeof customDomainSchema>;

export const subscribeSchema = z.object({
  channel: z.enum(['email', 'slack', 'telegram']),
  target: z.string().min(1, 'This field is required').max(512),
});

export type SubscribeForm = z.infer<typeof subscribeSchema>;

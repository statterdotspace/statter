// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { z } from 'zod';

export const integrationTargetSchema = z.object({
  name: z.string().max(255).optional(),
  containerId: z.string().min(1, 'Pick where issues should go').max(255),
  severityMapping: z.object({
    sev1: z.string().max(255).optional(),
    sev2: z.string().max(255).optional(),
    sev3: z.string().max(255).optional(),
  }),
  labels: z.array(z.string().min(1).max(100)).max(20),
  syncComments: z.boolean(),
  onResolve: z.enum(['comment', 'close']),
  reuseOpenIssueForMonitor: z.boolean(),
  includeErrorDetails: z.boolean(),
  enabled: z.boolean(),
  createRule: z.boolean(),
});

export type IntegrationTargetForm = z.infer<typeof integrationTargetSchema>;

export const githubAppSchema = z
  .object({
    baseUrl: z
      .string()
      .max(512)
      .refine((value) => !value || value.startsWith('https://'), 'Use an https:// URL'),
    organization: z.boolean(),
    org: z.string().max(39).optional(),
  })
  .refine((values) => !values.organization || /^[A-Za-z0-9-]+$/.test(values.org ?? ''), {
    path: ['org'],
    message: 'Enter the organization name',
  });

export type GithubAppForm = z.infer<typeof githubAppSchema>;

const GITLAB_GROUP = /^[A-Za-z0-9_][A-Za-z0-9_.-]*(?:\/[A-Za-z0-9_][A-Za-z0-9_.-]*)*$/;

export const gitlabAppSchema = z.object({
  name: z.string().max(255),
  baseUrl: z
    .string()
    .max(512)
    .refine((value) => !value || value.startsWith('https://'), 'Use an https:// URL'),
  applicationId: z.string().min(8, 'Paste the Application ID').max(255),
  applicationSecret: z.string().min(8, 'Paste the Application Secret').max(512),
  groups: z
    .string()
    .max(1000)
    .refine(
      (value) =>
        value
          .split(',')
          .map((group) => group.trim())
          .filter(Boolean)
          .every((group) => GITLAB_GROUP.test(group)),
      'Use group paths separated by commas'
    ),
});

export type GitlabAppForm = z.infer<typeof gitlabAppSchema>;

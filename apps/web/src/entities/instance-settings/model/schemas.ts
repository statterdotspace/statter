import { z } from 'zod';

export const mailFormSchema = z.object({
  fromEmail: z.union([z.literal(''), z.email('Enter a valid sender email')]),
  smtpPort: z
    .number('Port must be a number')
    .int('Port must be a whole number')
    .min(1, 'Port must be between 1 and 65535')
    .max(65535, 'Port must be between 1 and 65535'),
});

export const oauthFormSchema = z.object({
  redirectUri: z.union([z.literal(''), z.url('Enter a valid callback URL')]),
});

/** First problem of a failed parse, or `null` when the input is fine. */
export const firstIssue = (result: {
  success: boolean;
  error?: { issues: { message: string }[] };
}): string | null => (result.success ? null : (result.error?.issues[0]?.message ?? 'Invalid value'));

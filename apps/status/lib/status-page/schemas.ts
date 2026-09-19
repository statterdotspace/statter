import { z } from 'zod';

export const subscribeSchema = z.object({
  channel: z.enum(['email', 'slack', 'telegram']),
  target: z.string().min(1, 'This field is required').max(512),
});

export type SubscribeForm = z.infer<typeof subscribeSchema>;

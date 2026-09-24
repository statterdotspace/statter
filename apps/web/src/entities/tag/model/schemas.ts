import { z } from 'zod';

/** Preset tag colours offered in the create/edit UI, as named badges. */
export const TAG_COLORS = [
  { name: 'Red', value: '#ef4444' },
  { name: 'Orange', value: '#f97316' },
  { name: 'Yellow', value: '#eab308' },
  { name: 'Green', value: '#22c55e' },
  { name: 'Blue', value: '#3b82f6' },
  { name: 'Purple', value: '#8b5cf6' },
  { name: 'Pink', value: '#ec4899' },
  { name: 'Brown', value: '#a3622a' },
  { name: 'Gray', value: '#6b7280' },
] as const;

export const createTagSchema = z.object({
  name: z.string().min(1, 'Name is required').max(64),
  color: z
    .string()
    .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Invalid colour')
    .optional()
    .or(z.literal('')),
});

export type CreateTagForm = z.infer<typeof createTagSchema>;

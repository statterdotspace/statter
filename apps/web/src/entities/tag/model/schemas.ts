import { z } from 'zod';

/**
 * Preset tag colours. The stored value is a Tailwind palette name (e.g.
 * `"purple"`), rendered as a `text-<value>-500` utility class. Keep the
 * `@source inline(...)` safelist in `app/global.css` in sync with this list.
 */
export const TAG_COLORS = [
  { value: 'red', label: 'Red' },
  { value: 'orange', label: 'Orange' },
  { value: 'yellow', label: 'Yellow' },
  { value: 'green', label: 'Green' },
  { value: 'blue', label: 'Blue' },
  { value: 'purple', label: 'Purple' },
  { value: 'pink', label: 'Pink' },
  { value: 'amber', label: 'Amber' },
  { value: 'gray', label: 'Gray' },
] as const;

export const TAG_COLOR_CLASSES = {
  red: 'text-red-600 border-red-400 bg-red-100 hover:bg-red-100',
  orange: 'text-orange-600 border-orange-400 bg-orange-100 hover:bg-orange-100',
  yellow: 'text-yellow-600 border-yellow-400 bg-yellow-100 hover:bg-yellow-100',
  green: 'text-green-600 border-green-400 bg-green-100 hover:bg-green-100',
  blue: 'text-blue-600 border-blue-400 bg-blue-100 hover:bg-blue-100',
  purple: 'text-purple-600 border-purple-400 bg-purple-100 hover:bg-purple-100',
  pink: 'text-pink-600 border-pink-400 bg-pink-100 hover:bg-pink-100',
  amber: 'text-amber-600 border-amber-400 bg-amber-100 hover:bg-amber-100',
  gray: 'text-gray-600 border-gray-400 bg-gray-100 hover:bg-gray-100',
} as const;

export type TagColor = (typeof TAG_COLORS)[number]['value'];

export const TAG_COLOR_VALUES = TAG_COLORS.map((color) => color.value) as [TagColor, ...TagColor[]];

export const tagFormSchema = z.object({
  name: z.string().min(1, 'Name is required').max(64),
  color: z.enum(TAG_COLOR_VALUES).or(z.literal('')).optional(),
});

/** Create and edit share the same field shape. */
export const createTagSchema = tagFormSchema;
export const updateTagSchema = tagFormSchema;

export type CreateTagForm = z.infer<typeof createTagSchema>;
export type UpdateTagForm = z.infer<typeof updateTagSchema>;

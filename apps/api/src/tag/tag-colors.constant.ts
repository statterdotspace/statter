/** Allowed tag colours — Tailwind palette names stored on the tag. */
export const TAG_COLOR_VALUES = [
  'red',
  'orange',
  'yellow',
  'green',
  'blue',
  'purple',
  'pink',
  'amber',
  'gray',
] as const;

export type TagColor = (typeof TAG_COLOR_VALUES)[number];

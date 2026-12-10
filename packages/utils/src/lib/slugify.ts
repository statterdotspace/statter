/**
 * Converts a string to a URL-friendly slug: lowercase letters, digits and single hyphens,
 * without hyphens at the edges. Hyphens already present in the input are kept.
 * @param input - Input string
 * @returns Normalized slug
 */
export const slugify = (input: string): string => {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '') // Remove all except letters, numbers, spaces and hyphens
    .replace(/[\s-]+/g, '-') // Collapse spaces and repeated hyphens into one hyphen
    .replace(/^-|-$/g, ''); // Remove hyphens at the edges
};

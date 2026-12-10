/** Escapes `\`, `%` and `_` so user input is matched literally inside a LIKE/ILIKE pattern. */
export const escapeLikePattern = (value: string): string => value.replace(/[\\%_]/g, '\\$&');

/** Removes every trailing slash: `https://a.b//` → `https://a.b`. */
export const removeTrailingSlashes = (value: string): string => value.replace(/\/+$/, '');

/** Removes every leading slash: `//api/v1` → `api/v1`. */
export const removeLeadingSlashes = (value: string): string => value.replace(/^\/+/, '');

/** Joins a base URL and a path with exactly one slash between them. */
export const joinUrl = (base: string, path: string): string =>
  `${removeTrailingSlashes(base)}/${removeLeadingSlashes(path)}`;

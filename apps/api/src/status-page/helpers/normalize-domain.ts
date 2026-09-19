export const formatDomain = (value: string): string =>
  value
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '')
    .replace(/\.$/, '');

const HOSTNAME_PATTERN = /^(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/;

export const isValidDomain = (value: string): boolean => {
  const domain = formatDomain(value);
  if (domain.length > 253) return false;
  return HOSTNAME_PATTERN.test(domain);
};

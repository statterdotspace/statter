/** RFC 4180 quoting: only where needed, with embedded quotes doubled. */
export const escapeCsvCell = (value: string): string =>
  /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;

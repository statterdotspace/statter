import { SslGrade } from '@statter/database';

export function toGrade(value: string): SslGrade | null {
  const known = Object.values(SslGrade) as string[];
  return known.includes(value) ? (value as SslGrade) : null;
}

// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { createHash, createHmac, timingSafeEqual } from 'crypto';

export const safeEqual = (a: string, b: string): boolean => {
  const left = createHash('sha256').update(a, 'utf8').digest();
  const right = createHash('sha256').update(b, 'utf8').digest();
  return timingSafeEqual(left, right);
};

export const hmacSha256Hex = (secret: string, payload: Buffer | string): string =>
  createHmac('sha256', secret).update(payload).digest('hex');

export const firstHeader = (value: string | string[] | undefined): string | null => {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
};

import { createHash, timingSafeEqual } from 'crypto';

const digest = (value: string): Buffer => createHash('sha256').update(value).digest();

/**
 * Constant-time equality for secrets of any length: both sides are hashed first, so the
 * comparison time reveals neither the content nor the length of the expected value.
 */
export const safeEqualSecret = (provided: unknown, expected: string): boolean =>
  typeof provided === 'string' && timingSafeEqual(digest(provided), digest(expected));

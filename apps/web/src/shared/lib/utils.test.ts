import { cn, getCookieValue } from '@/shared/lib/utils';

describe('shared/lib/utils', () => {
  describe('cn', () => {
    it('merges class names and dedupes tailwind conflicts', () => {
      expect(cn('p-2', 'p-4', false && 'hidden', 'text-red-500')).toBe('p-4 text-red-500');
    });
  });

  describe('getCookieValue', () => {
    it('returns the decoded value for the requested cookie', () => {
      const cookies = 'foo=bar; workspaceId=abc%20123; other=1';
      expect(getCookieValue(cookies, 'workspaceId')).toBe('abc 123');
    });

    it('returns undefined when the cookie is absent', () => {
      expect(getCookieValue('foo=bar', 'missing')).toBeUndefined();
    });
  });
});

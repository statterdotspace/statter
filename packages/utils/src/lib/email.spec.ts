import { normalizeEmail } from './email';

describe('normalizeEmail', () => {
  it('trims and lower-cases', () => {
    expect(normalizeEmail('  Admin@Example.COM \n')).toBe('admin@example.com');
  });
});

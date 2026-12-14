import { safeEqualSecret } from './secret-compare';

describe('safeEqualSecret', () => {
  it('accepts an identical value', () => {
    expect(safeEqualSecret('s3cret-value', 's3cret-value')).toBe(true);
  });

  it('rejects different values, including different lengths', () => {
    expect(safeEqualSecret('s3cret-valuf', 's3cret-value')).toBe(false);
    expect(safeEqualSecret('s3cret', 's3cret-value')).toBe(false);
    expect(safeEqualSecret('', 's3cret-value')).toBe(false);
  });

  it('rejects non-string input (missing or repeated header)', () => {
    expect(safeEqualSecret(undefined, 'x')).toBe(false);
    expect(safeEqualSecret(['x'], 'x')).toBe(false);
  });
});

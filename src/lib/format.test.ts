import { describe, expect, it } from 'vitest';
import { fmtCurrency } from '@/lib/format';

describe('fmtCurrency', () => {
  it('formats any ISO currency with two decimals', () => {
    expect(fmtCurrency(1234.5, 'EUR')).toMatch(/1,234\.50/);
    expect(fmtCurrency(1234.5, 'EUR')).toContain('€');
    expect(fmtCurrency(10, 'CAD')).toMatch(/\$10\.00/);
  });

  it('falls back to the code for an unknown currency', () => {
    expect(fmtCurrency(5, 'NOT-A-CODE')).toBe('NOT-A-CODE 5.00');
  });
});

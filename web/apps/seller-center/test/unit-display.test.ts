import { describe, expect, it } from 'vitest';
import { otherUnit, showNumber } from '@afrotransact/product-builder/components/listings/form-model';

describe('unit display', () => {
  it('shows at most one decimal', () => {
    expect(otherUnit('25', 'kg')).toBe('55.1 lb');
    expect(otherUnit('70', 'cm')).toBe('27.6 in');
    expect(otherUnit('10', 'in')).toBe('25.4 cm');
    expect(showNumber(5.0)).toBe('5');
    expect(otherUnit('abc', 'kg')).toBe('');
  });
});

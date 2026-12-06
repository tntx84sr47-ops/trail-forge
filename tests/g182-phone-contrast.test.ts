import { describe, it, expect } from 'vitest';
import { contrastCssFilter, contrastStrength } from '../client/src/render/contrast-model.ts';

describe('G182 phone CSS contrast fallback', () => {
  it('maps strength to a CSS contrast() multiplier ≥ 1', () => {
    expect(contrastCssFilter(0)).toBe(1);
    expect(contrastCssFilter(contrastStrength('medium', false))).toBeGreaterThan(1);
    expect(contrastCssFilter(0.14)).toBeCloseTo(1 + 0.14 * 0.85);
    expect(contrastCssFilter(-1)).toBe(1);
  });
});

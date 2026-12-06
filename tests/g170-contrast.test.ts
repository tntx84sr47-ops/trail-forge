import { describe, it, expect } from 'vitest';
import { contrastStrength, applyContrast } from '../client/src/render/contrast-model.ts';

describe('G170 mild local contrast', () => {
  it('scales by quality and stays off on low/soft', () => {
    expect(contrastStrength('low', false)).toBe(0);
    expect(contrastStrength('medium', true)).toBe(0);
    expect(contrastStrength('medium', false)).toBeGreaterThan(0);
    expect(contrastStrength('high', false)).toBeGreaterThan(contrastStrength('medium', false));
    expect(contrastStrength('ultra', false)).toBeGreaterThan(contrastStrength('high', false));
    expect(contrastStrength('ultra', false)).toBeLessThanOrEqual(0.2);
  });

  it('pushes darks down and lights up around mid-grey', () => {
    const dark = applyContrast([0.2, 0.2, 0.2], 0.12);
    const light = applyContrast([0.8, 0.8, 0.8], 0.12);
    expect(dark[0]).toBeLessThan(0.2);
    expect(light[0]).toBeGreaterThan(0.8);
    expect(applyContrast([0.5, 0.5, 0.5], 0.12)[0]).toBeCloseTo(0.5, 5);
  });
});

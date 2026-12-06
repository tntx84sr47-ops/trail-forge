import { describe, it, expect } from 'vitest';
import { timeGrade } from '../client/src/render/grade-model.ts';
import { rainWetTarget, wetApproach, groundDarken, WET_ROUGHNESS } from '../client/src/render/wetness-model.ts';

describe('G167 wetness + time grade', () => {
  it('golden and blue hours are distinct; fogMul rises at dawn', () => {
    const noon = timeGrade(0.5, 'clear');
    const dawn = timeGrade(0.28, 'clear');
    const dusk = timeGrade(0.72, 'clear');
    const night = timeGrade(0.02, 'clear');
    expect(dawn.gold).toBeGreaterThan(noon.gold);
    expect(dusk.gold).toBeGreaterThan(noon.gold);
    expect(dawn.dawn).toBeGreaterThan(0);
    expect(dusk.dawn).toBe(0);
    expect(night.blue + dusk.blue).toBeGreaterThan(0);
    expect(dawn.fogMul).toBeGreaterThan(noon.fogMul);
    expect(timeGrade(0.5, 'storm').gloom).toBe(1);
  });

  it('rain soaks fast and dries slowly; fog leaves dew', () => {
    expect(rainWetTarget('storm')).toBe(1);
    expect(rainWetTarget('rain')).toBeGreaterThan(0.8);
    expect(rainWetTarget('fog')).toBeGreaterThan(0);
    expect(rainWetTarget('clear')).toBe(0);
    const soak = wetApproach(0, 1, 1);
    expect(soak).toBeGreaterThan(0.15);
    const dry = wetApproach(1, 0, 1);
    expect(dry).toBeGreaterThan(0.95); // ~1% per second at rate 0.008
    expect(groundDarken(1)).toBeCloseTo(0.45, 2);
    expect(groundDarken(0)).toBe(1);
    expect(WET_ROUGHNESS).toBeCloseTo(0.42, 2);
  });
});

import { describe, expect, it } from 'vitest';
import { clientSurface } from '../client/src/audio/env.ts';
import { stepSound } from '../client/src/audio/steps.ts';

describe('horse hoof sounds', () => {
  it('uses the existing hoof clip for every surface the bank has', () => {
    for (const surface of ['grass', 'sand', 'stone', 'wood', 'water', 'mud'] as const) {
      expect(stepSound(surface, 'horse')).toBe(`hoof-${surface}`);
    }
  });

  it('picks sand by the water, grass inland, mud in the rain, stone on a slope', () => {
    const base = { x: 0, z: 0, inWater: false, waterLevel: 0, builds: [] as { id: string; mat: string; x: number; z: number }[] };
    expect(clientSurface({ ...base, height: 1, slope: 0, weather: 'clear' })).toBe('sand');
    expect(clientSurface({ ...base, height: 4, slope: 0, weather: 'clear' })).toBe('grass');
    expect(clientSurface({ ...base, height: 1, slope: 0, weather: 'rain' })).toBe('mud');
    expect(clientSurface({ ...base, height: 4, slope: 0.7, weather: 'clear' })).toBe('stone');
    expect(clientSurface({ ...base, height: 4, slope: 0, weather: 'clear', inWater: true })).toBe('water');
    expect(stepSound(clientSurface({ ...base, height: 4, slope: 0, weather: 'clear' }), 'horse')).toBe('hoof-grass');
  });
});

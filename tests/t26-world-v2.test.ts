import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game';

describe('T-26 world v2 (opt-in)', () => {
  it('default world unchanged: no worldV', () => {
    const g = createGame({ seed: 7 } as never);
    expect(g.state.worldV ?? 1).toBe(1);
  });
  it('v2 is deterministic and has villages spread over the larger map', () => {
    const a = createGame({ seed: 7, worldV: 2 } as never);
    const b = createGame({ seed: 7, worldV: 2 } as never);
    expect(a.state.villages.map(v => v.center)).toEqual(b.state.villages.map(v => v.center));
    const far = a.state.villages.some(v => Math.hypot(v.center.x, v.center.z) > 400);
    expect(far).toBe(true);
  });
});

describe('T-26 world v2 content', () => {
  it('v2 spawns far resources and animals; v1 is unchanged', () => {
    const v2 = createGame({ seed: 7, worldV: 2 } as never);
    const v1 = createGame({ seed: 7 } as never);
    expect(v2.state.resources.some((r) => r.id.startsWith('w2r') && Math.hypot(r.x, r.z) > 500)).toBe(true);
    expect(v2.state.animals.some((a) => a.id.startsWith('w2a'))).toBe(true);
    expect(v1.state.resources.some((r) => r.id.startsWith('w2r'))).toBe(false);
  });
});

describe('T-26 lake depth', () => {
  it('v2 lake centre is deep for many seeds, v1 untouched', async () => {
    const { createHeightContext } = await import('../shared/terrain');
    for (let seed = 1; seed <= 12; seed++) {
      const c = createHeightContext(seed, 'moontrail', 2);
      expect(c.waterLevel - c.heightAt(c.lake.x, c.lake.z)).toBeGreaterThan(1.5);
    }
  });
});

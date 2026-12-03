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

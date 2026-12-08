import { describe, expect, it } from 'vitest';
import { MINIMAP_RANGE, horseFar } from '../shared/world/minimap-edge.ts';

/** W55 (S-b65212b): the child's 🗺️ button gets a 🐴 badge when the tamed horse is beyond the minimap range. */
const st = (hx: number, extra: Record<string, unknown> = {}, mounted = false) => ({
  player: { mounted, position: { x: 0, z: 0 } },
  horses: [{ tamed: false, x: 1, z: 0 }, { tamed: true, x: hx, z: 0, ...extra }],
});

describe('W55 horseFar', () => {
  it('far only beyond the minimap range, for the tamed horse, not while riding', () => {
    expect(horseFar(st(MINIMAP_RANGE + 1))).toBe(true);
    expect(horseFar(st(MINIMAP_RANGE - 1))).toBe(false);
    expect(horseFar(st(500, {}, true))).toBe(false); // riding
    expect(horseFar(st(500, { mounted: true }))).toBe(false);
    expect(horseFar({ player: { position: { x: 0, z: 0 } }, horses: [{ tamed: false, x: 900, z: 0 }] })).toBe(false); // no tamed horse
  });
});

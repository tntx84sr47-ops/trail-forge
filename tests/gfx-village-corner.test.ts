import { describe, expect, it } from 'vitest';
import type { GameState } from '../shared/types.ts';
import { pickCorner } from '../client/src/world/village-corner.ts';
import { CORNERS } from '../client/src/world/hub-stall-model.ts';

const site = { id: 'v-hearth', x: 0, z: 0, rot: 0.4 };
const world = (builds: unknown[] = []) => ({ builds }) as unknown as GameState;
const flat = () => 10;
const cornerAt = (c: number, out: number) => ({ x: site.x + out * Math.cos(site.rot + c), z: site.z - out * Math.sin(site.rot + c) });

describe('GFX-36 one corner rule for the village decor layers', () => {
  it('table → freight → notice board → slate: each layer takes a different corner (four corners, four layers)', () => {
    const taken: number[] = [];
    for (const out of [4.4, 4.2, 4.6, 4.3]) {
      const c = pickCorner(world(), site, out, taken, flat, -Infinity, 1.2);
      expect(CORNERS).toContain(c);
      taken.push(site.rot + c);
    }
    expect(new Set(taken.map((a) => a.toFixed(3))).size).toBe(4);
  });

  it('never in the water, never on another building, else the flattest', () => {
    const wet = cornerAt(CORNERS[0], 4.2);
    const lowThere = (x: number, z: number) => (Math.hypot(x - wet.x, z - wet.z) < 2 ? 0 : 10);
    expect(pickCorner(world(), site, 4.2, [], lowThere, 5)).not.toBe(CORNERS[0]);
    const busy = cornerAt(CORNERS[0], 4.2);
    expect(pickCorner(world([{ uid: 'house', x: busy.x, z: busy.z, native: true }]), site, 4.2, [], flat)).not.toBe(CORNERS[0]);
    const steep = cornerAt(CORNERS[0], 4.2);
    const bumpy = (x: number, z: number) => (Math.hypot(x - steep.x, z - steep.z) < 2 ? 10 + x : 10);
    const flatOne = pickCorner(world(), site, 4.2, [], bumpy);
    expect(flatOne).not.toBe(CORNERS[0]);
    expect(pickCorner(world([{ uid: site.id, x: 0, z: 0 }]), site, 4.2, [], flat)).toBe(CORNERS[0]); // its own building does not block it
  });
});

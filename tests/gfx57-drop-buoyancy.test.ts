/**
 * GFX-57 «things that fall in the water float or sink»: a drop landing in deep water floats (wood, cloth, leather …) on
 * the surface or sinks (stone, metal …) to the bottom; a river carries a floating pile downstream until it grounds in the
 * shallows; floating piles do not merge; without a context (or another map's heightAt) drops behave as before.
 */
import { describe, expect, it } from 'vitest';
import { DROP_PHYS, stepDrops, type PhysDrop } from '../shared/drop-physics.ts';
import { BUOY, floats } from '../shared/drop-buoyancy.ts';
import type { HeightContext } from '../shared/terrain.ts';
import type { GameState } from '../shared/types.ts';

// a round lake 30 m wide at the origin: water at 2 m, the bed 2 m deep in the middle, dry land outside
const bowl = (x: number, z: number) => { const r = Math.hypot(x, z); return r < 30 ? 2 - 2 * (1 - r / 30) : 2 + (r - 30) * 0.05; };
const lakeCtx = { heightAt: bowl, waterLevel: 2, lakeRadius: 30, lake: { x: 0, y: 2, z: 0 }, camp: { x: 100, y: 5, z: 100 } } as unknown as HeightContext;

// a straight river along +x far from the lake: 0.8 m deep up to x = 20, then a shallow bar (0.1 m)
const flat = () => 0;
const river = { width: 6, pts: [{ x: -100, z: 200 }, { x: 100, z: 200 }] };
const riverCtx = {
  heightAt: flat, waterLevel: -50, lakeRadius: 1, lake: { x: 0, y: -50, z: 0 }, camp: { x: 0, y: 0, z: 0 },
  world2: { bridges: [], riverAt: (x: number, z: number) => (Math.abs(z - 200) < 3 ? { river, d: Math.abs(z - 200), depth: x < 20 ? 0.8 : 0.1, surface: x < 20 ? 0.8 : 0.1 } : null) },
} as unknown as HeightContext;

function drop(id: string, item: string, x: number, z: number, from: { x: number; y: number; z: number }): PhysDrop {
  return { id, item, qty: 1, x, y: 0, z, fx: from.x, fy: from.y, fz: from.z, t: 0 } as PhysDrop;
}
function run(drops: PhysDrop[], ctx: HeightContext | undefined, h: (x: number, z: number) => number, sec: number, dt = 1 / 30) {
  const s = { drops } as unknown as GameState;
  for (let t = 0; t < sec; t += dt) {
    stepDrops(s, dt, h, ctx);
    for (const d of s.drops as PhysDrop[]) d.t += dt;
  }
  return s.drops as PhysDrop[];
}

describe('GFX-57 things that fall in the water float or sink', () => {
  it('wood, cloth, leather, bows float; stone, metal and iron tools sink', () => {
    for (const id of ['wood', 'plank', 'hide', 'canvas_coat', 'bow', 'arrow', 'saddle']) expect(floats(id), id).toBe(true);
    for (const id of ['stone', 'ingot', 'axe', 'pick', 'horseshoe', 'iron_shoes', 'unknown_thing']) expect(floats(id), id).toBe(false);
  });

  it('in the lake a plank rides the surface and an ingot lies on the bottom', () => {
    const [plank, ingot] = run([drop('p', 'plank', 0, 2, { x: 0, y: 4, z: 0 }), drop('i', 'ingot', 2, 0, { x: 0, y: 4, z: 0 })], lakeCtx, bowl, 4);
    expect(plank!.rest && plank!.float).toBe(true);
    expect(plank!.y).toBeCloseTo(2 - BUOY.sink, 6);
    expect(ingot!.rest && ingot!.sunk).toBe(true);
    expect(ingot!.float).toBeUndefined();
    expect(ingot!.y).toBeCloseTo(bowl(ingot!.x, ingot!.z) + DROP_PHYS.lift, 6);
    // the lake has no current: the plank stays where it fell
    const x = plank!.x, z = plank!.z;
    run([plank!], lakeCtx, bowl, 5);
    expect(Math.hypot(plank!.x - x, plank!.z - z)).toBeLessThan(1e-9);
  });

  it('on dry land and in shallows nothing changes', () => {
    const [a, b] = run([drop('a', 'wood', 40, 0, { x: 40, y: 6, z: 0 }), drop('b', 'wood', 29.5, 0, { x: 29.5, y: 4, z: 0 })], lakeCtx, bowl, 4);
    expect(a!.float).toBeUndefined();
    expect(a!.sunk).toBeUndefined();
    expect(b!.float).toBeUndefined(); // ~3 cm of water at the rim: wet ground
    expect(b!.y).toBeCloseTo(bowl(b!.x, b!.z) + DROP_PHYS.lift, 6);
  });

  it('a river carries a floating pile downstream and it grounds on the shallow bar', () => {
    const [d] = run([drop('r', 'wood', 0, 200, { x: 0, y: 3, z: 200 })], riverCtx, flat, 3);
    expect(d!.float).toBe(true);
    const x0 = d!.x;
    run([d!], riverCtx, flat, 10);
    expect(d!.x).toBeGreaterThan(x0 + 2); // drifted downstream (+x)
    run([d!], riverCtx, flat, 120);
    expect(d!.float).toBeUndefined(); // grounded on the bar
    expect(d!.x).toBeGreaterThanOrEqual(20);
    expect(d!.x).toBeLessThan(21);
    expect(d!.y).toBeCloseTo(DROP_PHYS.lift, 6);
  });

  it('floating piles of one item do not merge while they drift', () => {
    const out = run([drop('a', 'wood', 0, 1, { x: 0, y: 4, z: 0 }), drop('b', 'wood', 0.3, 1, { x: 0.3, y: 4, z: 0 })], lakeCtx, bowl, 4);
    expect(out.length).toBe(2);
  });

  it('without a context, or with another map\'s heightAt, drops behave as before', () => {
    const [a] = run([drop('a', 'plank', 0, 2, { x: 0, y: 4, z: 0 })], undefined, bowl, 4);
    expect(a!.float).toBeUndefined();
    expect(a!.y).toBeCloseTo(bowl(a!.x, a!.z) + DROP_PHYS.lift, 6);
    const other = (x: number, z: number) => bowl(x, z);
    const [b] = run([drop('b', 'plank', 0, 2, { x: 0, y: 4, z: 0 })], lakeCtx, other, 4);
    expect(b!.float).toBeUndefined();
  });

  it('is deterministic', () => {
    const mk = () => [drop('p', 'plank', 0, 2, { x: 0, y: 4, z: 0 }), drop('r', 'wood', 0, 200, { x: 0, y: 3, z: 200 })];
    const a = run(mk(), lakeCtx, bowl, 6);
    const b = run(mk(), lakeCtx, bowl, 6);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});

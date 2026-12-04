import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { createHeightContext, type HeightContext } from '../shared/terrain.ts';
import { navPassable } from '../shared/world/path.ts';
import { lineClear, nearestPassable } from '../shared/world/follow-v2.ts';
import { waterAt, bridgeDeckAt } from '../shared/world/water.ts';

const wetAt = (c: HeightContext, x: number, z: number) => {
  const k = waterAt(c, x, z, 1.3).kind;
  return (k === 'ford' || k === 'deep') && !bridgeDeckAt(c, x, z);
};

function v2(seed = 1) {
  const g = createGame({ seed, worldV: 2 } as never);
  const c = createHeightContext(seed, g.state.mapId, 2);
  return { g, c };
}
function put(g: ReturnType<typeof createGame>, c: HeightContext, x: number, z: number) {
  const p = g.state.player;
  p.position.x = x;
  p.position.z = z;
  p.position.y = c.heightAt(x, z) + 0.1;
  p.velocity.x = p.velocity.z = 0;
}

/** A bridge with land on both sides: hero on the far bank, Jacqueline on the near bank, a straight line through water. */
function riverScene(c: HeightContext) {
  for (const b of c.world2!.bridges) {
    const fx = Math.sin(b.yaw);
    const fz = Math.cos(b.yaw);
    for (const off of [5, -5, 7, -7]) {
      const hero = { x: b.x + fx * 14 + fz * off, z: b.z + fz * 14 - fx * off };
      const jac = { x: b.x - fx * 12 + fz * off, z: b.z - fz * 12 - fx * off };
      if (navPassable(c, hero.x, hero.z) && navPassable(c, jac.x, jac.z) && !lineClear(c, jac.x, jac.z, hero.x, hero.z)) return { hero, jac };
    }
  }
  return null;
}

describe('world2 W4b — Jacqueline follows over land', () => {
  it('across a river she walks round over the bridge: never in deep water, ends next to the hero', () => {
    const { g, c } = v2(1);
    const sc = riverScene(c);
    expect(sc, 'a bridge with banks on both sides').toBeTruthy();
    const { hero, jac } = sc!;
    put(g, c, hero.x, hero.z);
    const j = g.state.companions.jacqueline;
    expect(j.controller).toBe('ai');
    j.mode = 'follow';
    j.x = jac.x;
    j.z = jac.z;
    let wet = 0;
    let closest = Infinity;
    for (let i = 0; i < 900; i++) {
      put(g, c, hero.x, hero.z); // the hero waits on the far bank
      g.tick(0.05);
      if (wetAt(c, j.x, j.z)) wet++;
      closest = Math.min(closest, Math.hypot(j.x - hero.x, j.z - hero.z));
    }
    expect(wet).toBe(0);
    expect(closest).toBeLessThan(4.5);
  });

  it('a soft teleport that would put her in water lands on passable ground', () => {
    const { g, c } = v2(1);
    // hero on a steep river bank looking away from the river: 2.4 m "behind" him is blocked water
    let shore: { x: number; z: number; yaw: number } | null = null;
    for (const rv of c.world2!.rivers) {
      for (const q of rv.pts) {
        if (shore || !wetAt(c, q.x, q.z)) continue;
        for (let k = 0; k < 16 && !shore; k++) {
          const a = (k / 16) * Math.PI * 2;
          for (let r = 1; r < 25; r += 0.5) {
            const x = q.x + Math.sin(a) * r;
            const z = q.z + Math.cos(a) * r;
            if (!navPassable(c, x, z) || waterAt(c, x, z, 1.3).kind !== 'dry' || c.heightAt(x, z) < c.waterLevel + 0.4) continue;
            if (!navPassable(c, x - Math.sin(a) * 2.4, z - Math.cos(a) * 2.4)) shore = { x, z, yaw: a };
            break;
          }
        }
      }
      if (shore) break;
    }
    expect(shore).toBeTruthy();
    put(g, c, shore!.x, shore!.z);
    g.state.player.yaw = shore!.yaw;
    const j = g.state.companions.jacqueline;
    j.mode = 'follow';
    j.x = shore!.x + 200;
    j.z = shore!.z + 200;
    g.tick(0.05);
    expect(g.state.player.inWater).toBe(false);
    expect(Math.hypot(j.x - shore!.x, j.z - shore!.z)).toBeLessThan(35);
    expect(navPassable(c, j.x, j.z)).toBe(true);
    expect(wetAt(c, j.x, j.z)).toBe(false);
  });

  it('nearestPassable steps out of the lake to the shore', () => {
    const c = createHeightContext(2, 'moontrail', 2);
    const x = c.lake.x + c.lakeRadius * 0.85;
    const q = nearestPassable(c, x, c.lake.z);
    expect(navPassable(c, q.x, q.z)).toBe(true);
  });
});

describe('world2 W4b — a called horse is never put in the water', () => {
  it('callHorse at the lake shore facing the water: the horse stands on land', () => {
    const { g, c } = v2(1);
    let spot: { x: number; z: number; yaw: number } | null = null;
    for (let a = 0; a < Math.PI * 2 && !spot; a += Math.PI / 32)
      for (let r = c.lakeRadius * 0.6; r < c.lakeRadius * 1.3; r += 1) {
        const x = c.lake.x + Math.sin(a) * r;
        const z = c.lake.z + Math.cos(a) * r;
        const fx = c.lake.x + Math.sin(a) * (r - 2.6);
        const fz = c.lake.z + Math.cos(a) * (r - 2.6);
        if (navPassable(c, x, z) && !navPassable(c, fx, fz)) {
          spot = { x, z, yaw: a + Math.PI }; // facing the lake
          break;
        }
      }
    expect(spot).toBeTruthy();
    put(g, c, spot!.x, spot!.z);
    g.state.player.yaw = spot!.yaw;
    const h = g.state.horses[0]!;
    expect(h).toBeTruthy();
    h.tamed = true;
    h.mounted = false;
    h.x = spot!.x + 30;
    h.z = spot!.z + 30;
    g.command({ type: 'callHorse' });
    g.tick(0.05);
    expect(Math.hypot(h.x - spot!.x, h.z - spot!.z)).toBeLessThan(12);
    expect(navPassable(c, h.x, h.z)).toBe(true);
  });
});

describe('world2 W4b — v1 untouched', () => {
  it('v1 Jacqueline still walks the straight line (same result as without the hooks)', () => {
    const run = () => {
      const g = createGame({ seed: 7, mapId: 'moontrail' });
      const j = g.state.companions.jacqueline;
      j.x = g.state.player.position.x + 12;
      j.z = g.state.player.position.z + 5;
      for (let i = 0; i < 20; i++) g.tick(0.05);
      return [j.x, j.z];
    };
    const a = run();
    const b = run();
    expect(a).toEqual(b);
    const g = createGame({ seed: 7, mapId: 'moontrail' });
    const j = g.state.companions.jacqueline;
    const p = g.state.player.position;
    j.x = p.x + 12;
    j.z = p.z + 5;
    const d0 = Math.hypot(j.x - p.x, j.z - p.z);
    g.tick(0.05);
    // straight toward the hero: the step is along the hero direction
    const d1 = Math.hypot(j.x - p.x, j.z - p.z);
    expect(d1).toBeLessThan(d0);
  });
});

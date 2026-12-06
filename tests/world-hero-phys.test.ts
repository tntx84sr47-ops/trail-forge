/**
 * WORLD W-A3 stage c: the hero behind ?phys=1. The game moves the hero; the Jolt pass keeps only what the capsule
 * can really do on x / z: a tree trunk, a rock and a finished house stop it (sliding along), open ground does not.
 * Without the flag nothing loads and nothing changes.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { createHeroPhys, physFlag } from '../client/src/physics/hero-phys.ts';

const ready = async (h: { stats: { ready: boolean; error: string | null } }) => {
  for (let i = 0; i < 200 && !h.stats.ready && !h.stats.error; i++) await new Promise((r) => setTimeout(r, 10));
  expect(h.stats.error).toBeNull();
  expect(h.stats.ready).toBe(true);
};

describe('hero on Jolt (?phys=1)', () => {
  it('flag', () => {
    expect(physFlag('?phys=1')).toBe(true);
    expect(physFlag('?world=2&phys=1')).toBe(true);
    expect(physFlag('?phys=0')).toBe(false);
    expect(physFlag('')).toBe(false);
    const off = createHeroPhys(() => createGame({ seed: 1 }), false);
    off.update(0.1);
    expect(off.stats.on).toBe(false);
    expect(off.stats.ready).toBe(false);
  });

  it.each([1, 2] as const)('world v%i: walks the open ground freely, a tree trunk and a house stop it', async (V) => {
    const g = createGame({ seed: 42, worldV: V });
    const h = createHeroPhys(() => g, true);
    await ready(h);
    const p = g.state.player.position;
    const place = (x: number, z: number) => {
      p.x = x;
      p.z = z;
      p.y = g.heightAt(x, z) + 1;
    };
    // walk like the game does: position += v·dt, then the Jolt pass
    const walk = (vx: number, vz: number, secs: number, watch?: (x: number, z: number) => void) => {
      for (let i = 0; i < secs * 30; i++) {
        p.x += vx / 30;
        p.z += vz / 30;
        p.y = g.heightAt(p.x, p.z) + 1;
        h.update(1 / 30);
        watch?.(p.x, p.z);
      }
    };
    // a standing tree away from buildings
    const v = g.state.villages[0]!;
    const tree = g.state.resources
      .filter((r) => r.kind === 'tree' && r.hp > 0 && !g.state.resources.some((o) => o !== r && o.hp > 0 && Math.hypot(o.x - r.x, o.z - r.z) < 4))
      .sort((a, b) => Math.hypot(a.x - v.center.x, a.z - v.center.z) - Math.hypot(b.x - v.center.x, b.z - v.center.z))[0]!;
    expect(tree).toBeTruthy();
    place(tree.x, tree.z - 6);
    h.update(1 / 30); // builds the window around the hero
    walk(0, 0, 0.5);
    let minD = Infinity;
    walk(0, 3, 4, (x, z) => (minD = Math.min(minD, Math.hypot(x - tree.x, z - tree.z))));
    expect(minD, 'never through the trunk').toBeGreaterThan(0.6);
    expect(h.stats.blockedM).toBeGreaterThan(1);
    // open ground: 3 m/s for 2 s goes ~6 m
    const b0 = h.stats.blockedM;
    place(tree.x + 3, tree.z - 6);
    h.update(1 / 30);
    const sx = p.x;
    walk(3, 0, 2);
    // (may meet another obstacle on the way; accept ≥ 4.5 m of the 6)
    expect(p.x - sx).toBeGreaterThan(4.5);
    expect(h.stats.blockedM - b0).toBeLessThan(1.6);
    // a finished house
    const house = v.buildings.find((b) => b.stage === 'done' && b.type === 'house')!;
    place(house.x - 7, house.z);
    h.update(1 / 30);
    walk(0, 0, 0.3);
    let minH = Infinity;
    walk(3, 0, 4, (x, z) => (minH = Math.min(minH, Math.hypot(x - house.x, z - house.z))));
    expect(minH).toBeGreaterThan(2.3 + 0.3);
    console.log(`[W-A3c] v${V}: ${h.stats.bodies} bodies, ${h.stats.rebuilds} window builds, sweep ${h.stats.stepUs} µs`);
    h.dispose();
  }, 60_000);
});

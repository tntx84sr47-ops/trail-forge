/**
 * WORLD W-A3 (Physics P1): the Jolt adapter in Node (same code as the browser behind ?phys=1 and the room server).
 * A capsule hero stands on the real terrain heightfield, walks, is stopped by a house (sliding along it, never through),
 * a tree trunk and a rock; everything is destroyed on dispose. Prints cold start and memory for the registry.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { createPhysWorld, loadJolt } from '../shared/physics/jolt-world.ts';
import { SOLID_R } from '../shared/world/village-solids.ts';

describe('Jolt physics adapter', () => {
  it('loads once; cold start and memory are measured', async () => {
    const m0 = process.memoryUsage().rss;
    const t0 = performance.now();
    await loadJolt();
    const t1 = performance.now();
    const w = await createPhysWorld();
    const t2 = performance.now();
    console.log(`[W-A3] jolt load ${(t1 - t0).toFixed(0)} ms, world ${(t2 - t1).toFixed(1)} ms, rss +${((process.memoryUsage().rss - m0) / 1e6).toFixed(0)} MB`);
    expect(w.bodyCount).toBe(0);
    w.dispose();
  }, 60_000);

  it.each([1, 2] as const)('world v%i: hero on the heightfield, blocked by a house, a tree and a rock', async (V) => {
    const g = createGame({ seed: 42, worldV: V });
    const v = g.state.villages[0]!;
    const w = await createPhysWorld();
    const cx = v.center.x;
    const cz = v.center.z;
    const t0 = performance.now();
    w.addHeightfield(cx - 64, cz - 64, 1, 129, g.heightAt);
    const hfMs = performance.now() - t0;
    // the village's finished buildings as their footprint circles (the same ones villagers and the player use)
    let houses = 0;
    for (const b of v.buildings) {
      const r = SOLID_R[b.type];
      if (b.stage !== 'done' || !r) continue;
      w.addStaticCylinder(b.x, g.heightAt(b.x, b.z) - 0.5, b.z, r, 6);
      houses++;
    }
    expect(houses).toBeGreaterThan(0);
    // stands on the ground (within 15 cm of the game's height) after settling
    const sx = cx + 9;
    const sz = cz + 9;
    w.addCharacter('hero', sx, g.heightAt(sx, sz) + 0.5, sz);
    let s = w.moveCharacter('hero', 0, 0, 1 / 30);
    for (let i = 0; i < 60; i++) s = w.moveCharacter('hero', 0, 0, 1 / 30);
    expect(s.onGround).toBe(true);
    expect(Math.abs(s.y - g.heightAt(s.x, s.z))).toBeLessThan(0.15);
    // walk straight at a house for 6 s: never inside its circle, ends at its wall
    const h = v.buildings.find((b) => b.stage === 'done' && (b.type === 'house' || b.type === 'hall'))!;
    const hr = SOLID_R[h.type]!;
    const a0 = Math.atan2(h.x - s.x, h.z - s.z);
    w.setCharacterPosition('hero', h.x - Math.sin(a0) * (hr + 4), g.heightAt(h.x - Math.sin(a0) * (hr + 4), h.z - Math.cos(a0) * (hr + 4)) + 0.05, h.z - Math.cos(a0) * (hr + 4));
    let minD = Infinity;
    for (let i = 0; i < 180; i++) {
      s = w.moveCharacter('hero', Math.sin(a0) * 3, Math.cos(a0) * 3, 1 / 30);
      minD = Math.min(minD, Math.hypot(s.x - h.x, s.z - h.z));
      expect(Math.abs(s.y - g.heightAt(s.x, s.z))).toBeLessThan(0.6); // never falls through or flies
    }
    expect(minD).toBeGreaterThan(hr + 0.3);
    expect(minD).toBeLessThan(hr + 0.5);
    // a tree trunk and a rock in open ground
    const ox = cx - 40;
    const oz = cz - 40;
    w.addStaticCylinder(ox, g.heightAt(ox, oz) - 0.3, oz, 0.35, 6);
    w.addStaticSphere(ox + 6, g.heightAt(ox + 6, oz), oz, 0.9);
    for (const [tx, tr] of [[ox, 0.35], [ox + 6, 0.9]] as const) {
      w.setCharacterPosition('hero', tx, g.heightAt(tx, oz - 4) + 0.05, oz - 4);
      let m = Infinity;
      for (let i = 0; i < 120; i++) {
        s = w.moveCharacter('hero', 0, 3, 1 / 30);
        m = Math.min(m, Math.hypot(s.x - tx, s.z - oz));
      }
      expect(m, `obstacle r ${tr}`).toBeGreaterThan(tr + 0.25);
    }
    const t1 = performance.now();
    for (let i = 0; i < 300; i++) w.moveCharacter('hero', 1, 1, 1 / 30);
    console.log(`[W-A3] v${V}: heightfield 129² ${hfMs.toFixed(1)} ms, ${w.bodyCount} bodies, move ${(((performance.now() - t1) / 300) * 1000).toFixed(0)} µs/step`);
    w.dispose();
  }, 60_000);

  it('owns every destroy(): 30 create / use / dispose rounds do not grow the WASM heap', async () => {
    const Jolt = await loadJolt();
    const round = async () => {
      const w = await createPhysWorld(512);
      w.addHeightfield(0, 0, 2, 64, (x, z) => Math.sin(x * 0.1) + Math.cos(z * 0.13));
      for (let i = 0; i < 40; i++) w.addStaticCylinder(10 + (i % 8) * 6, 0, 10 + Math.floor(i / 8) * 6, 0.4, 5);
      const b = w.addStaticBox(70, 0, 70, 2, 2, 2, 0.4);
      w.removeBody(b);
      w.addCharacter('a', 5, 3, 5);
      for (let i = 0; i < 60; i++) w.moveCharacter('a', 2, 1, 1 / 30);
      w.dispose();
    };
    for (let i = 0; i < 5; i++) await round(); // warm-up: the allocator settles
    const heap0 = Jolt.HEAP8.length;
    for (let i = 0; i < 30; i++) await round();
    expect(Jolt.HEAP8.length, 'WASM heap after 30 more rounds').toBe(heap0);
  }, 60_000);
});

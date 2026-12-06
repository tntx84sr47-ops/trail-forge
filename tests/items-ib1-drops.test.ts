/**
 * ITEMS I-B1 (physics P3) — physical item piles: toss from the source, bounce, settle, never below the terrain, merge after
 * settling (plain items only), deterministic (server = host = guest), quantities conserved, old saves keep their piles,
 * and pickup is unchanged in the real game loop.
 */
import { describe, it, expect } from 'vitest';
import { DROP_PHYS, stepDrops, type PhysDrop } from '../shared/drop-physics.ts';
import { RoomSim } from '../server/world/room-sim.ts';
import { itemQty } from '../shared/inventory.ts';
import type { GameState } from '../shared/types.ts';

const flat = () => 2;
const slope = (x: number) => 2 + x * 0.6; // steep hillside
const bumpy = (x: number, z: number) => 2 + Math.sin(x * 3) * 0.8 + Math.cos(z * 2.5) * 0.6;

function drop(id: string, item: string, qty: number, x: number, z: number, from = { x: 0, y: 4, z: 0 }, row?: unknown): PhysDrop {
  return { id, item, qty, x, y: 0, z, fx: from.x, fy: from.y, fz: from.z, t: 0, ...(row ? { row } : {}) } as PhysDrop;
}
function run(drops: PhysDrop[], h: (x: number, z: number) => number, sec: number, dt = 1 / 30) {
  const s = { drops } as unknown as GameState;
  const trace: { y: number; g: number }[] = [];
  for (let t = 0; t < sec; t += dt) {
    stepDrops(s, dt, h);
    for (const d of s.drops as PhysDrop[]) d.t += dt; // create-game advances t after stepDrops
    const d0 = (s.drops as PhysDrop[])[0];
    if (d0) trace.push({ y: d0.y, g: h(d0.x, d0.z) });
  }
  return { drops: s.drops as PhysDrop[], trace };
}

describe('I-B1 physical item drops', () => {
  it('a drop is tossed from its source, lands near its target, bounces, and comes to rest', () => {
    const { drops, trace } = run([drop('d1', 'wood', 3, 2, 1)], flat, 3);
    const d = drops[0]!;
    expect(d.rest).toBe(true);
    expect(Math.hypot(d.x - 2, d.z - 1)).toBeLessThan(1.2); // lands near the target spot, slides a little
    expect(d.y).toBeCloseTo(2 + DROP_PHYS.lift, 6);
    // it started above the ground at the source and went up after touching down once (a bounce)
    expect(trace[0]!.y).toBeGreaterThan(2 + DROP_PHYS.lift);
    // a bounce: after falling, the height goes up again (a local minimum in mid-trajectory)
    const up = trace.findIndex((p, i) => i > 1 && trace[i - 1]!.y < trace[i - 2]!.y && p.y > trace[i - 1]!.y + 0.01);
    expect(up).toBeGreaterThan(0);
  });

  it('never below the terrain: steep slope, bumpy ground, big frame steps', () => {
    for (const h of [slope, bumpy]) {
      for (const dt of [1 / 60, 1 / 10, 0.5]) {
        const ds = Array.from({ length: 12 }, (_, i) => drop(`d${i}`, 'stone', 1, Math.cos(i) * 2.5, Math.sin(i) * 2.5, { x: 0, y: h(0, 0) + 1, z: 0 }));
        const { drops } = run(ds, (x, z) => h(x, z), 4, dt);
        for (const d of drops) {
          expect(d.y).toBeGreaterThanOrEqual(h(d.x, d.z) + DROP_PHYS.lift - 1e-9);
          expect(d.rest).toBe(true);
        }
      }
    }
  });

  it('every frame stays on or above the ground (no tunnelling while flying)', () => {
    const s = { drops: [drop('a', 'wood', 1, 3, 0, { x: 0, y: 6, z: 0 })] } as unknown as GameState;
    for (let i = 0; i < 120; i++) {
      stepDrops(s, 1 / 20, bumpy);
      const d = (s.drops as PhysDrop[])[0]!;
      d.t += 1 / 20;
      expect(d.y).toBeGreaterThanOrEqual(bumpy(d.x, d.z) + DROP_PHYS.lift - 1e-9);
    }
  });

  it('resting piles of the same plain item merge; quantities are conserved; unique rows never merge', () => {
    const axe = { id: 'axe', qty: 1, uid: 'u1', g: 2, dur: 30 };
    const ds = [
      drop('a', 'wood', 3, 1, 1),
      drop('b', 'wood', 4, 1.2, 1.1),
      drop('c', 'stone', 2, 1.1, 0.9),
      drop('x', 'axe', 1, 1.1, 1.0, undefined, axe),
      drop('y', 'axe', 1, 1.0, 1.05, undefined, { ...axe, uid: 'u2' }),
    ];
    const { drops } = run(ds, flat, 4);
    const wood = drops.filter((d) => d.item === 'wood');
    expect(wood.length).toBe(1);
    expect(wood[0]!.qty).toBe(7);
    expect(drops.filter((d) => d.item === 'stone').length).toBe(1);
    expect(drops.filter((d) => d.item === 'axe').length).toBe(2);
  });

  it('deterministic: the same drops and frames give the same positions (server = host = guest)', () => {
    const mk = () => [drop('a', 'wood', 3, 2, 1), drop('b', 'stone', 1, -1, 2), drop('c', 'fiber', 2, 0.5, -2)];
    const A = run(mk(), bumpy, 3).drops.map((d) => [d.id, d.x, d.y, d.z, d.qty]);
    const B = run(mk(), bumpy, 3).drops.map((d) => [d.id, d.x, d.y, d.z, d.qty]);
    expect(B).toEqual(A);
  });

  it('a drop from an older save (already lying, no velocity) stays where it is and is never sunk', () => {
    const d = drop('old', 'wood', 5, 4, 4);
    d.t = 30;
    d.y = 0;
    const { drops } = run([d], flat, 1);
    expect(drops[0]!.x).toBe(4);
    expect(drops[0]!.z).toBe(4);
    expect(drops[0]!.y).toBeCloseTo(2 + DROP_PHYS.lift, 6);
  });

  it('real game loop: a gather drop flies, settles on the ground and is picked up by walking over it (unchanged)', () => {
    const r = new RoomSim({ seed: 7 });
    r.join('dad', { profile: 'adult', char: 'hero' });
    const s = r.game.state;
    const p = s.player.position;
    const h = (x: number, z: number) => r.game.heightAt(x, z);
    const w0 = itemQty(s.inventory, 'wood' as never);
    (s.drops ??= []).push({ id: 'dz', item: 'wood', qty: 4, x: p.x + 3, y: h(p.x + 3, p.z) + 0.15, z: p.z, fx: p.x + 5, fy: h(p.x + 5, p.z) + 1, fz: p.z, t: 0 });
    for (let i = 0; i < 90; i++) r.game.tick(1 / 30);
    const d = s.drops!.find((x) => x.id === 'dz') as PhysDrop;
    expect(d).toBeTruthy();
    expect(d.rest).toBe(true);
    expect(d.y).toBeGreaterThanOrEqual(h(d.x, d.z) + DROP_PHYS.lift - 1e-6);
    r.place('dad', d.x, d.z);
    for (let i = 0; i < 10; i++) r.game.tick(1 / 30);
    expect(s.drops!.some((x) => x.id === 'dz')).toBe(false);
    expect(itemQty(s.inventory, 'wood' as never)).toBe(w0 + 4);
  });
});

import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { BLUEPRINT_IDS, placeKit } from '../shared/blueprints.ts';
import { previewKit } from '../shared/kit-preview.ts';

function world(seed: number) {
  const g = createGame({ seed });
  g.state.builds = [];
  g.state.inventory.length = 0;
  return g;
}
const give = (g: ReturnType<typeof world>, n: number) => {
  for (const id of ['wood', 'stone', 'plank', 'rope', 'fiber', 'scrap', 'iron', 'cloth', 'hide']) g.state.inventory.push({ id, qty: n } as never);
};

describe('G03 kit preview', () => {
  it('has the same verdict as placeKit over many spots, rotations and kits (and does not mutate)', () => {
    let okCount = 0;
    let badCount = 0;
    for (const seed of [11, 12]) {
      const g = world(seed);
      give(g, 999);
      const ctx = { heightAt: g.heightAt, waterLevel: g.waterLevel };
      for (const id of BLUEPRINT_IDS) {
        for (let i = 0; i < 40; i++) {
          const x = g.state.camp.x + ((i * 37) % 160) - 80;
          const z = g.state.camp.z + ((i * 91) % 160) - 80;
          const rot = ((i % 4) * Math.PI) / 2;
          const before = JSON.stringify([g.state.builds, g.state.inventory]);
          const pv = previewKit(g.state, id, x, z, rot, 'wood', ctx);
          expect(JSON.stringify([g.state.builds, g.state.inventory]), 'preview is read-only').toBe(before);
          const copy = structuredClone(g.state);
          let n = 0;
          const r = placeKit(copy, id, x, z, rot, 'wood', { ...ctx, nextUid: () => `t${n++}` });
          expect(pv.ok, `${id}@${x},${z}`).toBe(r.ok);
          if (!r.ok) expect(pv.reason).toBe(r.reason);
          if (r.ok) okCount++;
          else badCount++;
        }
      }
    }
    expect(okCount).toBeGreaterThan(20);
    expect(badCount).toBeGreaterThan(20);
  });
  it('cost is checked first and lists what is missing', () => {
    const g = world(21);
    g.state.inventory.push({ id: 'wood', qty: 1 } as never);
    const pv = previewKit(g.state, 'house', g.state.camp.x + 20, g.state.camp.z + 20, 0, 'wood', { heightAt: g.heightAt, waterLevel: g.waterLevel });
    expect(pv.reason).toBe('cost');
    expect(Object.keys(pv.missing).length).toBeGreaterThan(0);
    expect(pv.pieces.length).toBeGreaterThan(3);
  });
  it('marks each failing piece, reports relief on slopes, rejects unknown kits', () => {
    const g = world(22);
    give(g, 999);
    const slope = (x: number) => x * 0.3;
    const pv = previewKit(g.state, 'house', 0, 0, 0, 'wood', { heightAt: (x) => 10 + slope(x), waterLevel: 0 });
    expect(pv.relief).toBeGreaterThan(0.5);
    const wet = previewKit(g.state, 'house', 0, 0, 0, 'wood', { heightAt: (x) => (x > 0 ? 10 : -5), waterLevel: 0 });
    expect(wet.reason).toBe('water');
    expect(wet.pieces.some((p) => p.reason === 'water')).toBe(true);
    expect(wet.pieces.some((p) => !p.reason)).toBe(true);
    expect(previewKit(g.state, 'nope', 0, 0, 0, 'wood', { heightAt: () => 5, waterLevel: 0 }).reason).toBe('unknown');
  });
});

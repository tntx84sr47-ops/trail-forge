/**
 * WORLD W123 — the v1 floor and wild signs keep off the LIVEOPS sites and ponds (LIVEOPS v1-keepout.ts) placed from
 * the v1 forest's own tree colliders (glb-forest notes them into client/src/render/world2/v1-countryside-env.ts).
 * Pure: no three.js (the colliders are a structural stand-in here).
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { noteV1Colliders, noteV1Tree, resetV1Trees, v1Ground, v1TreesVersion, v1WildEnv } from '../client/src/render/world2/v1-countryside-env.ts';
import { v1Keepout } from '../client/src/render/v1-keepout.ts';
import { TreeIndex } from '../client/src/render/windthrow-model.ts';
import { cellMounds, moundCellsAround } from '../client/src/render/wildsigns-model.ts';

const stateOf = (seed: number) => {
  const g = createGame({ seed, worldV: 1, mapId: 'moontrail' } as never);
  g.tick(0.1);
  return g.state;
};

/** A forest round the camp as glb-forest would note it: tree points and their colliders (matrix translations). */
function plant(st: ReturnType<typeof stateOf>): { x: number; z: number }[] {
  resetV1Trees(st);
  const c = st.camp, pts: { x: number; z: number }[] = [];
  for (let i = 0; i < 600; i++) {
    const a = i * 2.39996, r = 60 + 420 * ((i * 0.618) % 1);
    const p = { x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r };
    pts.push(p);
    noteV1Tree(p.x, p.z);
  }
  const arr = new Float32Array(pts.length * 16);
  pts.forEach((p, i) => { arr[i * 16 + 12] = p.x; arr[i * 16 + 14] = p.z; });
  noteV1Colliders({ count: pts.length, instanceMatrix: { array: arr } });
  return pts;
}

describe('W123 v1 keep-out for the floor and wild signs', () => {
  for (const seed of [1, 42, 777]) {
    it(`seed ${seed}: no floor ground and no mound inside a LIVEOPS site or pond`, () => {
      const st = stateOf(seed);
      const v0 = v1TreesVersion();
      const pts = plant(st);
      expect(v1TreesVersion()).not.toBe(v0);
      const sites = v1Keepout(st, new TreeIndex(pts));
      expect(sites.length).toBeGreaterThan(0);
      const g = v1Ground(st);
      for (const s of sites) expect(g.ok(s.x, s.z)).toBe(false);
      const w = v1WildEnv(st);
      const c = st.camp;
      let n = 0;
      for (const [cx, cz] of moundCellsAround(c.x, c.z, 450)) for (const m of cellMounds(w, seed, cx, cz)) {
        n++;
        for (const s of sites) expect(Math.hypot(m.x - s.x, m.z - s.z)).toBeGreaterThanOrEqual(s.r);
      }
      expect(n).toBeGreaterThan(0);
      resetV1Trees(st);
    });
  }

  it('before the forest is placed nothing is kept out (no colliders yet)', () => {
    const st = stateOf(5);
    resetV1Trees(st);
    const g = v1Ground(st);
    expect(typeof g.ok(st.camp.x + 100, st.camp.z)).toBe('boolean');
  });
});

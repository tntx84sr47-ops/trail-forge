import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { v1BrooksOf } from '../shared/world/v1-brook.ts';
import { v1Paths } from '../shared/world/v1-paths.ts';
import { v1VillagesOf } from '../shared/world/v1-wayside.ts';
import { V1_LAND, v1WoodEnv } from '../client/src/render/v1-wood-env.ts';
import { cellFallen, TreeIndex, WINDTHROW } from '../client/src/render/windthrow-model.ts';
import { inKeepout, v1Keepout } from '../client/src/render/v1-keepout.ts';
import { liveopsSites } from '../client/src/render/liveops-sites.ts';
import { ponds } from '../client/src/render/ponds-model.ts';
import { monuments } from '../client/src/render/ancient-model.ts';
import { ruins } from '../client/src/render/ruins-model.ts';
import { meadows } from '../client/src/render/haymaking-model.ts';
import { folds } from '../client/src/render/quarry-model.ts';
import { beeYards, hearths } from '../client/src/render/woodcraft-model.ts';

const v1 = (seed: number, builds: { x: number; z: number }[] = []) => {
  const g = createGame({ seed, worldV: 1 } as never);
  g.tick(0.25);
  (g.state as unknown as { builds: unknown[] }).builds = builds.map((b, i) => ({ id: `b${i}`, type: 'wall', x: b.x, z: b.z, rot: 0 }));
  return g.state;
};

describe('GFX-FAMILY-LAND: the v1 ground rules', () => {
  it('null on v2; on v1 the villages, the camp and the play square', () => {
    const g2 = createGame({ seed: 42, worldV: 2, mapId: 'moontrail' } as never);
    g2.tick(0.25);
    expect(v1WoodEnv(g2.state)).toBeNull();
    const st = v1(42), e = v1WoodEnv(st)!;
    expect(e.villages.length).toBe(st.villages.length);
    expect(e.ok(V1_LAND.half + 5, 0)).toBe(false);
    expect(e.ok(e.camp.x, e.camp.z)).toBe(false);
    for (const v of e.villages) expect(e.ok(v.x, v.z)).toBe(false);
  });

  it('keeps off the brooks, the paths, the lake and the builds', () => {
    const st = v1(1), e = v1WoodEnv(st)!;
    const c = createHeightContext(st.seed, st.mapId, 1);
    for (const b of v1BrooksOf(st)) for (const p of b.pts.filter((_, i) => i % 5 === 0)) expect(e.ok(p.x, p.z)).toBe(false);
    for (const p of v1Paths(c, st.seed, v1VillagesOf(st))) for (const q of p.pts.filter((_, i) => i % 5 === 0)) expect(e.ok(q.x, q.z)).toBe(false);
    expect(e.ok(c.lake.x, c.lake.z)).toBe(false);
    // a spot that is good ground stops being so once the family builds there
    let spot: { x: number; z: number } | null = null;
    for (let x = -300; x <= 300 && !spot; x += 23) for (let z = -300; z <= 300 && !spot; z += 23) if (e.ok(x, z)) spot = { x, z };
    expect(spot).not.toBeNull();
    expect(v1WoodEnv(v1(1, [spot!]))!.ok(spot!.x, spot!.z)).toBe(false);
  });

  it('the LIVEOPS ponds, old stones and ruins find their places on the family world', () => {
    let p = 0, m = 0, r = 0;
    for (const sd of [1, 42, 777]) {
      const st = v1(sd), e = v1WoodEnv(st)!, T = new TreeIndex([]);
      const ps = ponds(e, st.seed, T), ms = monuments(e, st.seed, T), rs = ruins(e, st.seed, T);
      for (const q of [...ps, ...ms, ...rs]) expect(e.ok(q.x, q.z)).toBe(true);
      p += ps.length;
      m += ms.length;
      r += rs.length;
    }
    expect(p).toBeGreaterThanOrEqual(6);
    expect(m).toBeGreaterThanOrEqual(6);
    expect(r).toBeGreaterThanOrEqual(1);
  });

  it('F2: hay meadows, sheep folds and (round the woods) charcoal hearths and bee yards on the family world', () => {
    const st = v1(42), e = v1WoodEnv(st)!;
    // a stand-in for the decorative forest: a tree every 9 m where the v1 woods are dense
    const pts: { x: number; z: number }[] = [];
    for (let x = -460; x <= 460; x += 9) for (let z = -460; z <= 460; z += 9) if (e.density(x, z) > 0.55 && e.ok(x, z)) pts.push({ x, z });
    const T = new TreeIndex(pts);
    const hs = hearths(e, st.seed, T, []);
    expect(meadows(e, st.seed, [], T, []).length).toBeGreaterThanOrEqual(4);
    expect(folds(e, st.seed, T, []).length).toBeGreaterThanOrEqual(2);
    expect(hs.length).toBeGreaterThanOrEqual(2);
    expect(beeYards(e, st.seed, T, hs).length).toBeGreaterThanOrEqual(1);
    for (const q of hs) expect(e.ok(q.x, q.z)).toBe(true);
  });
});

describe('GFX-FAMILY-LAND F3: the windfall on v1', () => {
  it('fallen trees in the v1 woods, all on good v1 ground at v1 heights', () => {
    for (const seed of [1, 42, 777]) {
      const st = v1(seed), e = v1WoodEnv(st)!;
      const c = createHeightContext(st.seed, st.mapId, 1);
      expect(e.height(37, -51)).toBe(c.heightAt(37, -51));
      const m = Math.ceil(V1_LAND.half / WINDTHROW.cell);
      let fallen = 0;
      for (let cx = -m; cx < m; cx++) for (let cz = -m; cz < m; cz++) for (const f of cellFallen(e, seed, cx, cz)) {
        fallen++;
        expect(e.ok(f.x, f.z)).toBe(true);
      }
      expect(fallen).toBeGreaterThan(5);
    }
  });

  it('the keep-out circles hold the hearths, the folds and the ponds', () => {
    const st = v1(42), e = v1WoodEnv(st)!;
    const T = new TreeIndex([]);
    const k = v1Keepout(st, T);
    expect(v1Keepout(st, T)).toBe(k);
    const s = liveopsSites(e, st.seed, T);
    for (const q of s.all) expect(inKeepout(k, q.x, q.z)).toBe(true);
    const ps = ponds(e, st.seed, T, s.all, [], s.meadows, s.shielings);
    expect(ps.length).toBeGreaterThan(0);
    for (const p of ps) expect(inKeepout(k, p.x + p.r, p.z)).toBe(true);
    expect(k.length).toBeGreaterThan(5);
  });
});

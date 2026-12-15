/**
 * GFX-WILDSIGNS S1 (client/src/render/wildsigns-model.ts + wildsigns-env.ts, no three import): a beaver site sits on a
 * calm reach of a calm stream (never the Ridge run), clear of bridges, roads, the lake and every keep circle; its lodge
 * is upstream of the dam on one bank, its gnawed stumps on that bank on dry ground, its felled trunk lies toward the
 * water; the same world gives the same site.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { BEAVER, MOUNDS, TRAILS, beaverSites, cellMounds, gameTrails, wildsignsOn } from '../client/src/render/wildsigns-model.ts';
import { gradeAt, riverAtS } from '../client/src/render/riverbanks-model.ts';
import { wildEnv } from '../client/src/render/wildsigns-env.ts';
import { regionAt } from '../shared/world2-spawn.ts';

function env(seed: number) {
  const g = createGame({ seed, worldV: 2, mapId: 'moontrail' } as never);
  g.tick(0.25);
  return wildEnv(g.state)!;
}

describe('GFX-WILDSIGNS S1: beaver works', () => {
  for (const seed of [1, 42, 7]) {
    it(`seed ${seed}: a dam on a calm reach, the lodge upstream, stumps on its bank`, () => {
      const e = env(seed);
      const sites = beaverSites(e);
      expect(sites.length).toBeGreaterThanOrEqual(1);
      expect(new Set(sites.map((s) => s.river)).size).toBe(sites.length); // one per river
      for (const b of sites) {
        expect(BEAVER.rivers).toContain(b.river);
        const r = e.rivers.find((q) => q.id === b.river)!;
        for (let q = -BEAVER.span; q <= BEAVER.span; q += BEAVER.step) expect(gradeAt(r, b.s + q)).toBeLessThanOrEqual(BEAVER.maxGrade);
        for (const br of e.bridges) expect(Math.hypot(br.x - b.x, br.z - b.z)).toBeGreaterThanOrEqual(BEAVER.clear);
        for (const k of e.keep) expect(Math.hypot(k.x - b.x, k.z - b.z)).toBeGreaterThanOrEqual(k.r + BEAVER.clear);
        expect(e.road(b.x, b.z)).toBe(false);
        expect(e.inLake!(b.x, b.z)).toBe(false);
        // the lodge: upstream of the dam (against the flow), at the water's edge on the chosen bank
        const tx = Math.sin(b.flow), tz = Math.cos(b.flow);
        expect((b.lodge.x - b.x) * tx + (b.lodge.z - b.z) * tz).toBeLessThan(-BEAVER.lodgeUp * 0.6);
        const l = riverAtS(r, b.s - BEAVER.lodgeUp);
        expect(((b.lodge.x - l.x) * l.tz - (b.lodge.z - l.z) * l.tx) * b.side).toBeGreaterThan(r.width / 2 - 0.5);
        // the stumps: on the lodge's bank, dry ground, apart
        expect(b.stumps.length).toBeGreaterThan(4);
        for (const s of b.stumps) {
          const p = riverAtS(r, b.s - BEAVER.lodgeUp);
          expect(((s.x - p.x) * p.tz - (s.z - p.z) * p.tx) * b.side).toBeGreaterThan(0);
          expect(e.ok(s.x, s.z)).toBe(true);
          expect(Math.hypot(s.x - b.lodge.x, s.z - b.lodge.z)).toBeGreaterThanOrEqual(BEAVER.stumpMin);
          for (const o of b.stumps) if (o !== s) expect(Math.hypot(o.x - s.x, o.z - s.z)).toBeGreaterThanOrEqual(1.6);
        }
        expect(b.log.len).toBeGreaterThanOrEqual(5);
      }
      expect(beaverSites(env(seed))).toEqual(sites);
    });
  }

  it('S2: molehills in lines in the open grass, anthills under the pines, clear of everything', () => {
    const e = env(42);
    const all: ReturnType<typeof cellMounds> = [];
    for (let cx = -41; cx < 41; cx++) for (let cz = -41; cz < 41; cz++) all.push(...cellMounds(e, 42, cx, cz));
    const moles = all.filter((m) => m.kind === 'mole'), ants = all.filter((m) => m.kind === 'ant');
    expect(moles.length).toBeGreaterThan(500);
    expect(ants.length).toBeGreaterThan(10);
    // moles: open ground, mostly meadow and wild; each hill has a neighbour within the tunnel spacing (they come in lines)
    expect(moles.filter((m) => ['meadow', 'wild', 'lake'].includes(regionAt(m.x, m.z))).length / moles.length).toBeGreaterThan(0.95);
    let lonely = 0;
    for (const m of moles) if (!moles.some((o) => o !== m && Math.hypot(o.x - m.x, o.z - m.z) <= MOUNDS.gapMax + 1e-9)) lonely++;
    expect(lonely / moles.length).toBeLessThan(0.1);
    // ants: under the pines (forest, ridge) in the woods
    for (const a of ants) {
      expect(['forest', 'ridge']).toContain(regionAt(a.x, a.z));
      expect(e.density!(a.x, a.z)).toBeGreaterThan(MOUNDS.woodMin);
    }
    for (const m of all) {
      expect(e.ok(m.x, m.z)).toBe(true);
      expect(e.road(m.x, m.z)).toBe(false);
      expect(e.blocked!(m.x, m.z)).toBe(false);
      expect(Math.hypot(m.x - e.camp!.x, m.z - e.camp!.z)).toBeGreaterThanOrEqual(MOUNDS.campClear);
      let gap = Infinity;
      for (const k of e.keep) gap = Math.min(gap, Math.hypot(k.x - m.x, k.z - m.z) - k.r - m.r);
      expect(gap).toBeGreaterThanOrEqual(0);
    }
    expect(cellMounds(env(42), 42, 3, -2)).toEqual(cellMounds(e, 42, 3, -2));
  });

  for (const seed of [1, 42]) {
    it(`seed ${seed} S3: game trails from the woods' edge to the water, never over roads or keep circles`, () => {
      const e = env(seed);
      const ts = gameTrails(e, seed);
      expect(ts.length).toBeGreaterThan(10);
      expect(ts.length).toBeLessThanOrEqual(TRAILS.max);
      for (const t of ts) {
        const a = t.pts[0]!, z = t.pts[t.pts.length - 1]!;
        const d = e.density!(a.x, a.z);
        expect(d).toBeGreaterThanOrEqual(TRAILS.edgeMin);
        expect(d).toBeLessThanOrEqual(TRAILS.edgeMax);
        // it ends at the water: at a river's edge or in the lake
        const atRiver = e.rivers.some((r) => r.pts.some((p) => Math.hypot(p.x - z.x, p.z - z.z) < r.width / 2 + 1));
        expect(atRiver || e.inLake!(z.x, z.z)).toBe(true);
        for (let i = 1; i < t.pts.length; i++) expect(Math.hypot(t.pts[i]!.x - t.pts[i - 1]!.x, t.pts[i]!.z - t.pts[i - 1]!.z)).toBeCloseTo(TRAILS.step, 6);
        for (const p of t.pts) if (p.on) {
          expect(e.road(p.x, p.z)).toBe(false);
          expect(e.keep.some((k) => Math.hypot(k.x - p.x, k.z - p.z) < k.r)).toBe(false);
        }
        for (const o of ts) if (o !== t) expect(Math.hypot(o.pts[0]!.x - a.x, o.pts[0]!.z - a.z)).toBeGreaterThanOrEqual(TRAILS.apart);
      }
      expect(gameTrails(env(seed), seed)).toEqual(ts);
    });
  }

  it('reach per quality; ?wildsigns=0', () => {
    expect(BEAVER.reach.low).toBe(0);
    expect(BEAVER.reach.medium!).toBeLessThan(BEAVER.reach.high!);
    expect(MOUNDS.reach.low).toBe(0);
    expect(TRAILS.reach.low).toBe(0);
    expect(wildsignsOn('?wildsigns=0')).toBe(false);
    expect(wildsignsOn('')).toBe(true);
  });
});

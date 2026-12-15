/**
 * GFX-RIVERBANKS R1 (client/src/render/riverbanks-model.ts + riverbanks-env.ts, no three import): boulders stand in
 * the channel, more on steep reaches (the Ridge run) than on the flat lake outflow, clear of bridges, the swim pool, the
 * diving stone, roads, the lake and every keep circle, apart from each other; their foam follows the gradient and their
 * flow points downstream; gravel bars sit at the waterline on the inside of bends; deterministic.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { BANKS, BANKS2, SHORE, bankThings, lakeShore, boulders, gradeAt, gravelBars, riverAtS, riverbanksOn } from '../client/src/render/riverbanks-model.ts';
import { bankEnv } from '../client/src/render/riverbanks-env.ts';

function env(seed: number, mapId: 'moontrail' | 'florida' = 'moontrail') {
  const g = createGame({ seed, worldV: 2, mapId } as never);
  g.tick(0.25);
  return bankEnv(g.state)!;
}

describe('GFX-RIVERBANKS R1: boulders, foam and gravel bars in the v2 rivers', () => {
  for (const seed of [1, 42]) {
    it(`seed ${seed}: boulders in the channel, more where the river falls`, () => {
      const e = env(seed);
      const bs = boulders(e);
      expect(bs.length).toBeGreaterThan(80);
      const per = (id: string) => bs.filter((b) => b.river === id).length / (e.rivers.find((r) => r.id === id)!.pts.at(-1)!.s / 100);
      expect(per('ridge_run')).toBeGreaterThan(per('lake_outflow') * 3); // the mountain stream is the rocky one
      for (const b of bs) {
        const r = e.rivers.find((q) => q.id === b.river)!;
        // inside the channel: the nearest centre-line point is within 0.4 of the width
        let best = Infinity, bestS = 0;
        for (const p of r.pts) { const d = Math.hypot(p.x - b.x, p.z - b.z); if (d < best) { best = d; bestS = p.s; } }
        expect(best).toBeLessThan(r.width * 0.4 + BANKS.step);
        expect(b.r).toBeGreaterThanOrEqual(BANKS.rMin);
        expect(b.r).toBeLessThanOrEqual(BANKS.rMax);
        for (const br of e.bridges) expect(Math.hypot(br.x - b.x, br.z - b.z)).toBeGreaterThanOrEqual(BANKS.bridgeClear + r.width / 2 + b.r);
        for (const k of e.keep) expect(Math.hypot(k.x - b.x, k.z - b.z)).toBeGreaterThanOrEqual(k.r + b.r);
        expect(e.road(b.x, b.z)).toBe(false);
        expect(e.inLake!(b.x, b.z)).toBe(false);
        for (const o of bs) if (o !== b) expect(Math.hypot(o.x - b.x, o.z - b.z)).toBeGreaterThanOrEqual(o.r + b.r + 0.6 - 1e-9);
        // the flow points downstream: the surface does not rise 5 m further along it
        const c = riverAtS(r, bestS);
        expect(Math.cos(b.flow - Math.atan2(c.tx, c.tz))).toBeGreaterThan(0.5);
        expect(b.foam).toBeCloseTo(Math.min(1, 0.35 + gradeAt(r, bestS) * 6), 0);
      }
      const bars = gravelBars(e);
      expect(bars.length).toBeGreaterThan(3);
      for (const g of bars) {
        const r = e.rivers.find((q) => q.id === g.river)!;
        let best = Infinity;
        for (const p of r.pts) best = Math.min(best, Math.hypot(p.x - g.x, p.z - g.z));
        expect(best).toBeGreaterThan(r.width / 2 - g.wide * 0.1 - BANKS.step); // at the water line
        expect(best).toBeLessThan(r.width / 2 + BANKS.step);
        for (const k of e.keep) expect(Math.hypot(k.x - g.x, k.z - g.z)).toBeGreaterThanOrEqual(k.r + g.len / 2);
      }
      for (let i = 1; i < bars.length; i++) if (bars[i]!.river === bars[i - 1]!.river) expect(Math.hypot(bars[i]!.x - bars[i - 1]!.x, bars[i]!.z - bars[i - 1]!.z)).toBeGreaterThan(BANKS.barGap * 0.5);
      expect(boulders(env(seed))).toEqual(bs); // deterministic
    });
  }

  for (const seed of [1, 42]) {
    it(`seed ${seed} R2: rushes on calm water, stones on fast water, snags on the outer banks`, () => {
      const e = env(seed);
      const ts = bankThings(e);
      const per = (id: string, k: string) => ts.filter((t) => t.river === id && t.kind === k).length / (e.rivers.find((r) => r.id === id)!.pts.at(-1)!.s / 100);
      expect(per('lake_outflow', 'rush')).toBeGreaterThan(per('ridge_run', 'rush') * 2);
      expect(per('ridge_run', 'bankstone')).toBeGreaterThan(per('lake_outflow', 'bankstone') * 3);
      expect(ts.filter((t) => t.kind === 'snag').length).toBeGreaterThan(0);
      for (const t of ts) {
        const r = e.rivers.find((q) => q.id === t.river)!;
        let best = Infinity;
        for (const p of r.pts) best = Math.min(best, Math.hypot(p.x - t.x, p.z - t.z));
        // on the water's edge, not mid-channel and not up the bank
        expect(best).toBeGreaterThan(r.width / 2 - 0.4 - BANKS2.step);
        expect(best).toBeLessThan(r.width / 2 + 1 + BANKS2.step);
        for (const br of e.bridges) expect(Math.hypot(br.x - t.x, br.z - t.z)).toBeGreaterThanOrEqual(BANKS.bridgeClear + r.width / 2);
        for (const k of e.keep) expect(Math.hypot(k.x - t.x, k.z - t.z)).toBeGreaterThanOrEqual(k.r);
        expect(e.road(t.x, t.z)).toBe(false);
        expect(e.inLake!(t.x, t.z)).toBe(false);
      }
      expect(bankThings(env(seed))).toEqual(ts);
    });
  }

  for (const seed of [1, 42]) {
    it(`seed ${seed} R3: shingle, stones and driftwood at the lake's real shoreline, none in the river mouths`, () => {
      const e = env(seed);
      const L = e.lake!;
      const { bars, things } = lakeShore(e);
      expect(bars.length).toBeGreaterThan(3);
      expect(things.filter((t) => t.kind === 'bankstone').length).toBeGreaterThan(15);
      expect(things.filter((t) => t.kind === 'snag').length).toBeGreaterThan(2);
      for (const t of [...bars, ...things]) {
        const a = Math.atan2(t.z - L.z, t.x - L.x);
        const shore = L.bank(a)!;
        const d = Math.hypot(t.x - L.x, t.z - L.z) - shore;
        expect(d).toBeGreaterThan(-1); // not out in the lake
        expect(d).toBeLessThan(3); // not up in the meadow
        for (const r of e.rivers) for (const p of r.pts) expect(Math.hypot(p.x - t.x, p.z - t.z)).toBeGreaterThanOrEqual(r.width / 2 + SHORE.mouthClear);
        for (const k of e.keep) expect(Math.hypot(k.x - t.x, k.z - t.z)).toBeGreaterThanOrEqual(k.r);
        expect(e.road(t.x, t.z)).toBe(false);
      }
      expect(lakeShore(env(seed))).toEqual({ bars, things });
    });
  }

  it('reach per quality; ?riverbanks=0', () => {
    expect(BANKS.reach.low).toBe(0);
    expect(BANKS.reach.medium!).toBeLessThan(BANKS.reach.high!);
    expect(riverbanksOn('?riverbanks=0')).toBe(false);
    expect(riverbanksOn('')).toBe(true);
  });
});

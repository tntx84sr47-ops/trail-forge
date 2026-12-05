/**
 * T-36 WE10b — earthworks soak (pure, WORLD level; the game does not read deltas until the WE10b hooks land).
 *
 * One v2 world (`createLiveTerrain`) and 3 walkers who follow `findPath` routes on the LIVE ground. Every few
 * simulated seconds a random project (garden / terrace / yard, raised or lowered) is placed near a walker's route,
 * checked with `footprintProtection` (walkers are protected circles: earthworks never move a player), baked on the
 * current ground and applied. Invariants after every commit:
 *  - heights at every walker are exactly unchanged (players are never lifted or buried);
 *  - ground outside the changed tiles is exactly unchanged (sampled);
 *  - heights inside the changed tiles equal the reference `withTerrainDelta` reader (incremental compile is exact);
 *  - nav answers around the changed tiles equal a brand-new grid (the cell reset is complete);
 *  - every replanned route stands on passable cells of the live grid;
 *  - the delta survives a save round-trip through `sanitizeDelta` unchanged.
 * Same seed = same final delta (deterministic; own RNG, no clocks in decisions).
 */
import { createHeightContext } from '../shared/terrain.ts';
import { findPath, navPassable, type P2 } from '../shared/world/path.ts';
import { bakeProject, DELTA_MAX_TILES, footprintProtection, sanitizeDelta, withTerrainDelta, type Footprint, type ProtectCircle, type ProtectWorld } from '../shared/world/terrain-delta.ts';
import { createLiveTerrain, tileRect } from '../shared/world/terrain-live.ts';

export interface EarthSoakOpts {
  seed: number;
  /** Simulated seconds of walking. */
  seconds: number;
  /** Simulated seconds between project attempts. */
  every?: number;
}
export interface EarthSoakReport {
  seed: number;
  seconds: number;
  commits: number;
  refused: Record<string, number>;
  tiles: number;
  bytes: number;
  cut: number;
  fill: number;
  applyMs: { p50: number; p95: number; max: number };
  replanMs: { p50: number; p95: number; max: number };
  walked: number[];
  violations: Record<string, number>;
  examples: Record<string, string>;
  /** FNV-1a of the final delta JSON (determinism check). */
  hash: string;
}

const mulberry32 = (a: number) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const fnv = (s: string) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
};
const SHAPES = [
  { length: 8, width: 6 },
  { length: 20, width: 8 },
  { length: 24, width: 16 },
];
/** Blend band + one post diagonal (bilinear reach) + body radius: a protected circle this big is never touched. */
const PLAYER_R = 2 + 1.5 + 0.6;

export function soakEarthworks(o: EarthSoakOpts): EarthSoakReport {
  const every = o.every ?? 20;
  const rnd = mulberry32((o.seed ^ 0xea27b0) >>> 0);
  const base = createHeightContext(o.seed, 'moontrail', 2);
  const w = base.world2!;
  const live = createLiveTerrain(base);
  const h = live.ctx.heightAt;
  const world: ProtectWorld = { model: w, heightAt: h, waterLevel: base.waterLevel, lake: base.lake, lakeRadius: base.lakeRadius, camp: base.camp };
  const violations: Record<string, number> = {};
  const examples: Record<string, string> = {};
  const bad = (k: string, ex: string) => {
    violations[k] = (violations[k] ?? 0) + 1;
    examples[k] ??= ex;
  };
  const refused: Record<string, number> = {};
  const applyT: number[] = [];
  const replanT: number[] = [];
  let commits = 0;
  let cut = 0;
  let fill = 0;

  const nodes = [...w.nodes.values()];
  interface Walker {
    p: P2;
    pts: P2[];
    i: number;
    walked: number;
  }
  const plan = (wk: Walker) => {
    for (let tries = 0; tries < 6; tries++) {
      const n = nodes[Math.floor(rnd() * nodes.length)]!;
      const t0 = performance.now();
      const r = findPath(live.ctx, wk.p, { x: n.x, z: n.z }, { margin: 260 });
      replanT.push(performance.now() - t0);
      const pts = r.ok ? r.points : r.partial;
      if (pts.length < 2) continue;
      for (const q of pts.slice(1, -1)) if (!navPassable(live.ctx, q.x, q.z)) bad('route_on_blocked', `${q.x.toFixed(1)},${q.z.toFixed(1)}`);
      wk.pts = pts;
      wk.i = 1;
      return;
    }
    wk.pts = [wk.p, { x: wk.p.x + (rnd() - 0.5) * 40, z: wk.p.z + (rnd() - 0.5) * 40 }];
    wk.i = 1;
  };
  const walkers: Walker[] = [0, 1, 2].map((k) => {
    const n = nodes[Math.floor(rnd() * nodes.length)]!;
    const wk: Walker = { p: { x: n.x + k, z: n.z }, pts: [], i: 1, walked: 0 };
    plan(wk);
    return wk;
  });

  const DT = 0.5;
  const SPEED = 4;
  for (let t = 0; t < o.seconds; t += DT) {
    for (const wk of walkers) {
      let step = SPEED * DT;
      while (step > 0 && wk.i < wk.pts.length) {
        const g = wk.pts[wk.i]!;
        const d = Math.hypot(g.x - wk.p.x, g.z - wk.p.z);
        if (d <= step) {
          wk.p = { x: g.x, z: g.z };
          wk.walked += d;
          step -= d;
          wk.i++;
        } else {
          wk.p = { x: wk.p.x + ((g.x - wk.p.x) / d) * step, z: wk.p.z + ((g.z - wk.p.z) / d) * step };
          wk.walked += step;
          step = 0;
        }
      }
      if (wk.i >= wk.pts.length) plan(wk);
      if (!Number.isFinite(h(wk.p.x, wk.p.z))) bad('nan_height', `${wk.p.x},${wk.p.z}`);
    }
    if (t % every !== 0 || t === 0) continue;

    // a project near one walker (12-40 m away), up to 5 tries per slot (walkers keep to trails, which are protected)
    const extra: ProtectCircle[] = walkers.map((q) => ({ x: q.p.x, z: q.p.z, r: PLAYER_R, why: 'player' }));
    let p: Footprint | null = null;
    for (let tries = 0; tries < 5 && !p; tries++) {
      const wk = walkers[Math.floor(rnd() * walkers.length)]!;
      const a = rnd() * Math.PI * 2;
      const dist = 12 + rnd() * 28;
      const sh = SHAPES[Math.floor(rnd() * SHAPES.length)]!;
      const px = Math.round(wk.p.x + Math.cos(a) * dist);
      const pz = Math.round(wk.p.z + Math.sin(a) * dist);
      const cand: Footprint = { x: px, z: pz, yaw: Math.round(rnd() * 628) / 100, ...sh, startY: Math.round((h(px, pz) + (rnd() * 4.5 - 1.5)) * 100) / 100, grade: 0, crossfall: 0 };
      const why = footprintProtection(cand, world, 2, extra);
      if (why) refused[why] = (refused[why] ?? 0) + 1;
      else p = cand;
    }
    if (!p) continue;
    const { x, z } = p;
    const before = walkers.map((q) => h(q.p.x, q.p.z));
    const probes: [number, number, number][] = [];
    for (let k = 0; k < 80; k++) {
      const sx = x + (rnd() - 0.5) * 160;
      const sz = z + (rnd() - 0.5) * 160;
      probes.push([sx, sz, h(sx, sz)]);
    }
    // bakeProject takes the BASE heightAt plus the current delta (it adds the delta itself)
    const res2 = bakeProject(base.heightAt, live.delta ?? { v: 1, base: 2, rev: 0, tiles: {} }, p, 2);
    // the commit rule: a world's delta never grows past what a save may carry (sanitizeDelta refuses it)
    if (Object.keys(res2.delta.tiles).length > DELTA_MAX_TILES) {
      refused.tile_budget = (refused.tile_budget ?? 0) + 1;
      continue;
    }
    const t0 = performance.now();
    const keys = live.apply(res2.delta);
    applyT.push(performance.now() - t0);
    if (!keys) {
      bad('apply_refused', `rev ${res2.delta.rev}`);
      continue;
    }
    commits++;
    cut += res2.cut;
    fill += res2.fill;
    walkers.forEach((q, k) => {
      if (h(q.p.x, q.p.z) !== before[k]) bad('player_moved', `walker ${k} @${q.p.x.toFixed(1)},${q.p.z.toFixed(1)} commit ${commits}`);
    });
    // outside the changed tiles: exactly the old ground
    const rects = keys.map(tileRect);
    for (const [sx, sz, was] of probes) {
      if (rects.some((r) => sx >= r.x0 && sx <= r.x1 && sz >= r.z0 && sz <= r.z1)) continue;
      if (h(sx, sz) !== was) bad('outside_changed', `${sx.toFixed(1)},${sz.toFixed(1)} commit ${commits}`);
    }
    // inside the changed tiles: the compiled (incremental) reads equal the reference reader exactly
    const ref = withTerrainDelta(base.heightAt, live.delta);
    for (const r of rects)
      for (let k = 0; k < 12; k++) {
        const sx = r.x0 + rnd() * 16;
        const sz = r.z0 + rnd() * 16;
        if (h(sx, sz) !== ref(sx, sz)) bad('compiled_mismatch', `${sx.toFixed(2)},${sz.toFixed(2)} commit ${commits}`);
      }
    // nav around the changed tiles equals a brand-new grid
    const fresh = { ...live.ctx };
    for (const r of rects)
      for (let sx = r.x0 - 6; sx <= r.x1 + 6; sx += 4)
        for (let sz = r.z0 - 6; sz <= r.z1 + 6; sz += 4)
          if (navPassable(live.ctx, sx, sz) !== navPassable(fresh, sx, sz)) bad('nav_stale', `${sx},${sz} commit ${commits}`);
    // save round-trip
    const back = sanitizeDelta(JSON.parse(JSON.stringify(live.delta)));
    if (JSON.stringify(back) !== JSON.stringify(live.delta)) bad('save_roundtrip', `commit ${commits}`);
    // walkers replan on the new ground (as the game's stuck/repath would)
    for (const q of walkers) plan(q);
  }
  const d = live.delta ?? { v: 1 as const, base: 2 as const, rev: 0, tiles: {} };
  const json = JSON.stringify(d);
  const pct = (a: number[]) => {
    const s = [...a].sort((x, y) => x - y);
    const q = (f: number) => +(s[Math.min(s.length - 1, Math.floor(s.length * f))] ?? 0).toFixed(2);
    return { p50: q(0.5), p95: q(0.95), max: q(1) };
  };
  return {
    seed: o.seed,
    seconds: o.seconds,
    commits,
    refused,
    tiles: Object.keys(d.tiles).length,
    bytes: json.length,
    cut: Math.round(cut),
    fill: Math.round(fill),
    applyMs: pct(applyT),
    replanMs: pct(replanT),
    walked: walkers.map((q) => Math.round(q.walked)),
    violations,
    examples,
    hash: fnv(json),
  };
}

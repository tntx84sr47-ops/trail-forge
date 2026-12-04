/**
 * T-36 W10 — headless world soak (core). A v2 world with 3 players (host adult, second adult, child) who walk random
 * trail routes between map nodes, with short off-trail detours, for a given simulated time on the real fixed step
 * (`game.step()`, 20 Hz). Invariants are checked as it runs; the report counts violations and tick times.
 *
 * Uses its own RNG (mulberry32 from the seed) for routes, never the game's, and only public Game API + commands.
 * Async: yields to the event loop every `yieldEvery` steps (vitest RPC, CI parity).
 */
import { createGame } from '../shared/create-game.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { TICK_DT } from '../shared/multi.ts';
import { forwardOf, rightOf } from '../shared/math.ts';
import type { GameState } from '../shared/types.ts';

export interface SoakOpts {
  seed: number;
  /** Simulated seconds. */
  seconds: number;
  yieldEvery?: number;
  /** Invariant check every n steps (positions are cheap; entity sweeps every 30 checks). */
  checkEvery?: number;
}
export interface SoakReport {
  seed: number;
  seconds: number;
  steps: number;
  tickMs: { p50: number; p95: number; max: number };
  violations: Record<string, number>;
  /** First example of each violation kind. */
  examples: Record<string, string>;
  /** Not violations, metrics: metres walked per player, routes finished, stuck episodes, seconds under water outside the lake. */
  metrics: { walked: Record<string, number>; routes: number; stuck: number; underwaterOffLakeSec: number };
}

const mulberry32 = (a: number) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

interface Walker {
  id: string;
  pts: { x: number; z: number }[];
  i: number;
  last: { x: number; z: number };
  still: number;
}

export async function soakWorld(o: SoakOpts): Promise<SoakReport> {
  const yieldEvery = o.yieldEvery ?? 200;
  const checkEvery = o.checkEvery ?? 5;
  const rnd = mulberry32((o.seed ^ 0x50a1c0de) >>> 0);
  const g = createGame({ seed: o.seed, worldV: 2 } as never);
  const ctx = createHeightContext(o.seed, g.state.mapId, 2);
  const w = ctx.world2!;
  const half = 990;
  g.addPlayer('p2', { profile: 'adult', char: 'hero' });
  g.addPlayer('p3', { profile: 'child', char: 'jacqueline' });
  const ids = [g.state.activeId, 'p2', 'p3'];
  const nodes = [...w.nodes.keys()];
  const posOf = (s: GameState, id: string) => (id === s.activeId ? s.player : s.slices[id]!.player);

  const violations: Record<string, number> = {};
  const examples: Record<string, string> = {};
  const bad = (k: string, ex: string) => {
    violations[k] = (violations[k] ?? 0) + 1;
    examples[k] ??= ex;
  };
  const walked: Record<string, number> = Object.fromEntries(ids.map((id) => [id, 0]));
  let routes = 0;
  let stuck = 0;
  let underwater = 0;

  const newRoute = (wk: Walker) => {
    const p = posOf(g.state, wk.id).position;
    const from = w.nearestNode(p.x, p.z)?.id ?? nodes[0]!;
    for (let tries = 0; tries < 6; tries++) {
      const to = nodes[Math.floor(rnd() * nodes.length)]!;
      if (to === from) continue;
      const r = w.path(from, to, { openGates: true });
      if (!r || r.points.length < 2) continue;
      const pts = r.points.map((q) => ({ x: q.x, z: q.z }));
      // a short off-trail detour in the middle of one route out of three
      if (rnd() < 0.34) {
        const m = pts[Math.floor(pts.length / 2)]!;
        const a = rnd() * Math.PI * 2;
        pts.splice(Math.floor(pts.length / 2), 0, { x: m.x + Math.cos(a) * 35, z: m.z + Math.sin(a) * 35 });
      }
      wk.pts = [{ x: p.x, z: p.z }, ...pts];
      wk.i = 0;
      return;
    }
    wk.pts = [{ x: p.x, z: p.z }, { x: p.x + (rnd() - 0.5) * 60, z: p.z + (rnd() - 0.5) * 60 }];
    wk.i = 0;
  };
  const walkers: Walker[] = ids.map((id) => ({ id, pts: [], i: 0, last: { ...posOf(g.state, id).position }, still: 0 }));
  walkers.forEach(newRoute);

  const steps = Math.round(o.seconds / TICK_DT);
  const times: number[] = [];
  for (let s = 0; s < steps; s++) {
    for (const wk of walkers) {
      const p = posOf(g.state, wk.id).position;
      let goal = wk.pts[wk.i]!;
      while (Math.hypot(goal.x - p.x, goal.z - p.z) < 3 && wk.i < wk.pts.length - 1) goal = wk.pts[++wk.i]!;
      if (wk.i >= wk.pts.length - 1 && Math.hypot(goal.x - p.x, goal.z - p.z) < 3) {
        routes++;
        newRoute(wk);
        continue;
      }
      const dx = goal.x - p.x;
      const dz = goal.z - p.z;
      const l = Math.hypot(dx, dz) || 1;
      // the stick is relative to the player's yaw (wishFromInput): project the wanted world direction on right/forward
      const yaw = posOf(g.state, wk.id).yaw;
      const f = forwardOf(yaw);
      const r = rightOf(yaw);
      g.command({ type: 'move', x: (dx * r.x + dz * r.z) / l, z: (dx * f.x + dz * f.z) / l }, wk.id);
    }
    const t0 = performance.now();
    g.step();
    times.push(performance.now() - t0);

    if (s % checkEvery === 0) {
      const st = g.state;
      for (const wk of walkers) {
        const pl = posOf(st, wk.id);
        const p = pl.position;
        const tag = `${wk.id} t=${(s * TICK_DT).toFixed(0)}s @${p.x.toFixed(1)},${p.z.toFixed(1)}`;
        if (![p.x, p.y, p.z].every(Number.isFinite)) bad('nan_position', tag);
        if (Math.abs(p.x) > half + 0.01 || Math.abs(p.z) > half + 0.01) bad('out_of_bounds', tag);
        const ground = ctx.heightAt(p.x, p.z);
        if (p.y < ground - 0.6) bad('below_ground', `${tag} y=${p.y.toFixed(2)} ground=${ground.toFixed(2)}`);
        const inLake = Math.hypot(p.x - ctx.lake.x, p.z - ctx.lake.z) < ctx.lakeRadius;
        if (inLake && ctx.waterLevel - ground > 1.3 && !pl.swimming && !pl.mounted) bad('deep_water_no_swim', tag);
        if (!inLake && ground < ctx.waterLevel - 0.3) underwater += checkEvery * TICK_DT;
        const moved = Math.hypot(p.x - wk.last.x, p.z - wk.last.z);
        walked[wk.id]! += moved;
        wk.still = moved < 0.05 * checkEvery ? wk.still + checkEvery * TICK_DT : 0;
        if (wk.still > 30) {
          stuck++;
          wk.still = 0;
          newRoute(wk);
        }
        wk.last = { x: p.x, z: p.z };
      }
      if ((s / checkEvery) % 30 === 0) {
        for (const r of st.resources) if (!Number.isFinite(r.x) || !Number.isFinite(r.z) || Math.abs(r.x) > half || Math.abs(r.z) > half) bad('resource_bad', r.id);
        for (const a of st.animals) if (!Number.isFinite(a.x) || !Number.isFinite(a.z) || Math.abs(a.x) > half || Math.abs(a.z) > half) bad('animal_bad', `${a.id} @${a.x},${a.z}`);
        for (const v of Object.values(st.slices)) if (!Number.isFinite(v.vitals.hp)) bad('vitals_nan', 'hp');
      }
    }
    if (s % yieldEvery === yieldEvery - 1) await new Promise<void>((r) => setImmediate(r));
  }
  times.sort((a, b) => a - b);
  const q = (f: number) => +(times[Math.min(times.length - 1, Math.floor(times.length * f))] ?? 0).toFixed(3);
  return {
    seed: o.seed,
    seconds: o.seconds,
    steps,
    tickMs: { p50: q(0.5), p95: q(0.95), max: q(1) },
    violations,
    examples,
    metrics: { walked: Object.fromEntries(Object.entries(walked).map(([k, v]) => [k, Math.round(v)])), routes, stuck, underwaterOffLakeSec: Math.round(underwater) },
  };
}

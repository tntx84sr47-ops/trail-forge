/**
 * GFX-WILDSIGNS — pure rules (no three.js; render/wildsigns.ts and the tests use it): the traces animals leave in the
 * v2 world, placed deterministically from the world's own data.
 *
 * S1 beaver works. Beavers dam slow, small streams (never a torrent: the Ridge run is too steep), on a straight calm
 * reach away from people (bridges, roads, villages). The dam is a bank-to-bank wall of sticks and mud, bowed upstream
 * against the current; the lodge is a dome of sticks on the bank of the pond above it, its foot in the water; round it
 * on that bank stand the stumps of the trees they felled, gnawed to a point (the hourglass cut), with pale chips at
 * their foot, and one felled trunk lies from the bank into the water.
 */
import { BANKS, gradeAt, hash01, riverAtS, type BankEnv, type BankRiver } from './riverbanks-model.ts';

export const BEAVER = {
  /** Rivers beavers live on (the calm ones), one site each at most. */
  rivers: ['quiet', 'lake_outflow'] as readonly string[],
  /** The reach must be calmer than this (m of fall per m) for ±`span` m round the dam. */
  maxGrade: 0.012,
  span: 24,
  /** Sample step along the river (m). */
  step: 6,
  /** Clear of bridges, roads, the lake and keep circles by this much round the whole site (m). */
  clear: 28,
  /** The lodge sits this far upstream of the dam (m); the stumps within this ring of it on its bank (m). */
  lodgeUp: 11,
  stumps: 8,
  stumpMin: 5,
  stumpMax: 16,
  /** Drawn within this distance of the camera per quality (m). */
  reach: { low: 0, medium: 140, high: 200, ultra: 260 } as Readonly<Record<string, number>>,
} as const;

export const wildsignsOn = (search: string): boolean => new URLSearchParams(search).get('wildsigns') !== '0';

export interface WildEnv extends BankEnv {
  height(x: number, z: number): number;
  /** dry ground something may stand on (world2-spawn okGround) */
  ok(x: number, z: number): boolean;
  /** S2: wood density 0..1 (region-trees densityAt), RegionId, the camp, worked ground (Meadow fields, mill) */
  density?(x: number, z: number): number;
  region?(x: number, z: number): string;
  camp?: { x: number; z: number };
  blocked?(x: number, z: number): boolean;
}

export interface Stump {
  x: number;
  z: number;
  yaw: number;
  /** trunk radius (m) */
  r: number;
}

export interface BeaverSite {
  river: string;
  /** along-river distance of the dam */
  s: number;
  x: number;
  z: number;
  surface: number;
  /** downstream yaw (atan2(tx, tz)) */
  flow: number;
  /** the river's width there (m) */
  width: number;
  /** the bank of the lodge: +1 or −1 (the normal (tz, −tx) × side) */
  side: 1 | -1;
  lodge: { x: number; z: number; surface: number; r: number };
  stumps: Stump[];
  /** the felled trunk: its butt on the bank, lying into the water at `yaw` */
  log: { x: number; z: number; yaw: number; len: number };
}

function siteClear(env: WildEnv, r: BankRiver, x: number, z: number, rad: number): boolean {
  for (const b of env.bridges) if (Math.hypot(b.x - x, b.z - z) < rad + BANKS.bridgeClear + r.width / 2) return false;
  for (const k of env.keep) if (Math.hypot(k.x - x, k.z - z) < k.r + rad) return false;
  if (env.inLake) for (let a = 0; a < 8; a++) if (env.inLake(x + Math.cos(a) * rad, z + Math.sin(a) * rad)) return false;
  for (let a = 0; a < 8; a++) if (env.road(x + Math.cos((a * Math.PI) / 4) * rad, z + Math.sin((a * Math.PI) / 4) * rad)) return false;
  return !env.road(x, z);
}

/** S1: the beaver sites (one per calm river at most). */
export function beaverSites(env: WildEnv): BeaverSite[] {
  const out: BeaverSite[] = [];
  for (const r of env.rivers) {
    if (!BEAVER.rivers.includes(r.id)) continue;
    const end = r.pts[r.pts.length - 1]!.s;
    // every calm, clear candidate; then a fixed pick among them
    const cands: number[] = [];
    for (let s = BEAVER.span + 10; s < end - BEAVER.span - 10; s += BEAVER.step) {
      let calm = true;
      for (let q = -BEAVER.span; q <= BEAVER.span && calm; q += BEAVER.step) if (gradeAt(r, s + q) > BEAVER.maxGrade) calm = false;
      if (!calm) continue;
      const c = riverAtS(r, s);
      if (!siteClear(env, r, c.x, c.z, BEAVER.clear)) continue;
      cands.push(s);
    }
    if (!cands.length) continue;
    const s = cands[Math.floor(hash01(r.id, 7001) * cands.length)]!;
    const c = riverAtS(r, s);
    const side: 1 | -1 = hash01(r.id, 7002) < 0.5 ? 1 : -1;
    const nx = c.tz * side, nz = -c.tx * side;
    // the lodge: upstream, on the chosen bank, its centre at the water's edge
    const l = riverAtS(r, s - BEAVER.lodgeUp);
    const lr = 2 + 0.5 * hash01(r.id, 7003);
    const lodge = { x: l.x + l.tz * side * (r.width / 2 + 0.3), z: l.z - l.tx * side * (r.width / 2 + 0.3), surface: l.surface, r: lr };
    // the stumps: on the lodge's bank, back from the water, on dry ground
    const stumps: Stump[] = [];
    for (let i = 0; i < BEAVER.stumps * 3 && stumps.length < BEAVER.stumps; i++) {
      const u = (j: number) => hash01(r.id, 7100 + i * 7 + j);
      const along = (u(1) - 0.5) * 2 * BEAVER.stumpMax;
      const back = r.width / 2 + 2 + u(2) * (BEAVER.stumpMax - 4);
      const p = riverAtS(r, s - BEAVER.lodgeUp + along);
      const x = p.x + p.tz * side * back, z = p.z - p.tx * side * back;
      const d = Math.hypot(x - lodge.x, z - lodge.z);
      if (d < BEAVER.stumpMin || d > BEAVER.stumpMax + 4) continue;
      if (!env.ok(x, z) || env.road(x, z) || env.keep.some((k) => Math.hypot(k.x - x, k.z - z) < k.r + 0.5)) continue;
      if (stumps.some((o) => Math.hypot(o.x - x, o.z - z) < 1.6)) continue;
      stumps.push({ x, z, yaw: u(3) * Math.PI * 2, r: 0.13 + 0.15 * u(4) });
    }
    // the felled trunk: its butt next to the nearest stump to the water, lying out over the pond, slanting downstream
    const butt = [...stumps].sort((a, b) => Math.hypot(a.x - lodge.x, a.z - lodge.z) - Math.hypot(b.x - lodge.x, b.z - lodge.z))[0];
    const lx = butt ? butt.x - nx * 0.4 : lodge.x + c.tx * 5, lz = butt ? butt.z - nz * 0.4 : lodge.z + c.tz * 5;
    const log = { x: lx, z: lz, yaw: Math.atan2(-nx + c.tx * 0.5, -nz + c.tz * 0.5), len: 5 + 2 * hash01(r.id, 7004) };
    out.push({ river: r.id, s, x: c.x, z: c.z, surface: c.surface, flow: Math.atan2(c.tx, c.tz), width: r.width, side, lodge, stumps, log });
  }
  return out;
}

/**
 * S2: molehills and anthills. A mole pushes up a line of fresh earth mounds along its tunnel, a metre or two apart, in
 * open grass (never in the woods or on worked fields); red wood ants pile a cone of needles on the floor of pine woods.
 * World on a CELL m grid: a cell has a mole run or an anthill with a chance by region and cover.
 */
export const MOUNDS = {
  cell: 24,
  /** Mole runs per cell, by region, in open ground (wood density below `openMax`). */
  mole: { meadow: 0.22, wild: 0.1, lake: 0.08 } as Readonly<Record<string, number>>,
  openMax: 0.25,
  /** Hills per run, and their spacing along the tunnel (m). */
  hillsMin: 5,
  hillsMax: 12,
  gapMin: 1.2,
  gapMax: 2.6,
  /** Anthills per cell under pines (wood density above `woodMin`), by region. */
  ant: { forest: 0.14, ridge: 0.08 } as Readonly<Record<string, number>>,
  woodMin: 0.4,
  /** Gentle ground only (m of rise per m). */
  maxSlope: 0.2,
  campClear: 40,
  reach: { low: 0, medium: 60, high: 95, ultra: 125 } as Readonly<Record<string, number>>,
} as const;

export interface Mound {
  kind: 'mole' | 'ant';
  x: number;
  z: number;
  /** radius (m) */
  r: number;
  yaw: number;
}

const hh = (seed: number, cx: number, cz: number, k: number) => hash01(`${seed}:${cx}:${cz}`, k);

function moundOk(env: WildEnv, x: number, z: number, r: number): boolean {
  if (!env.ok(x, z) || env.road(x, z) || env.blocked?.(x, z)) return false;
  if (env.camp && Math.hypot(x - env.camp.x, z - env.camp.z) < MOUNDS.campClear) return false;
  if (env.keep.some((k) => Math.hypot(k.x - x, k.z - z) < k.r + r)) return false;
  const e = 1;
  const g = Math.hypot(env.height(x + e, z) - env.height(x - e, z), env.height(x, z + e) - env.height(x, z - e)) / (2 * e);
  return g <= MOUNDS.maxSlope;
}

/** The mounds of cell (cx, cz). */
export function cellMounds(env: WildEnv, seed: number, cx: number, cz: number): Mound[] {
  const out: Mound[] = [];
  if (!env.region || !env.density) return out;
  const C = MOUNDS.cell;
  const x0 = (cx + 0.2 + 0.6 * hh(seed, cx, cz, 1)) * C, z0 = (cz + 0.2 + 0.6 * hh(seed, cx, cz, 2)) * C;
  const reg = env.region(x0, z0), d = env.density(x0, z0);
  const u = hh(seed, cx, cz, 3);
  if (d < MOUNDS.openMax && u < (MOUNDS.mole[reg] ?? 0)) {
    // a meandering tunnel line
    const n = MOUNDS.hillsMin + Math.floor(hh(seed, cx, cz, 4) * (MOUNDS.hillsMax - MOUNDS.hillsMin + 1));
    let a = hh(seed, cx, cz, 5) * Math.PI * 2, x = x0, z = z0;
    for (let i = 0; i < n; i++) {
      const r = 0.28 + 0.16 * hh(seed, cx, cz, 10 + i);
      if (moundOk(env, x, z, r)) out.push({ kind: 'mole', x, z, r, yaw: hh(seed, cx, cz, 30 + i) * Math.PI * 2 });
      a += (hh(seed, cx, cz, 50 + i) - 0.5) * 1.1;
      const step = MOUNDS.gapMin + (MOUNDS.gapMax - MOUNDS.gapMin) * hh(seed, cx, cz, 70 + i);
      x += Math.cos(a) * step;
      z += Math.sin(a) * step;
    }
  } else if (d > MOUNDS.woodMin && u < (MOUNDS.ant[reg] ?? 0)) {
    const r = 0.5 + 0.45 * hh(seed, cx, cz, 6);
    if (moundOk(env, x0, z0, r)) out.push({ kind: 'ant', x: x0, z: z0, r, yaw: hh(seed, cx, cz, 7) * Math.PI * 2 });
  }
  return out;
}

/** Cells whose square touches the disc of radius `r` round (x, z). */
export function moundCellsAround(x: number, z: number, r: number): [number, number][] {
  const c = MOUNDS.cell;
  const out: [number, number][] = [];
  for (let cx = Math.floor((x - r) / c); cx <= Math.floor((x + r) / c); cx++) {
    for (let cz = Math.floor((z - r) / c); cz <= Math.floor((z + r) / c); cz++) {
      const nx = Math.max(cx * c, Math.min(x, (cx + 1) * c)), nz = Math.max(cz * c, Math.min(z, (cz + 1) * c));
      if (Math.hypot(nx - x, nz - z) <= r) out.push([cx, cz]);
    }
  }
  return out;
}

/**
 * S3: game trails. Deer and boar walk the same line from the cover of the woods down to the water every evening and
 * wear a narrow path of bare earth into the grass: it starts at a wood's edge, heads for the nearest river bank or
 * lake shore, bends round steep ground and meanders a little. Never drawn over a road, a village or a keep circle.
 */
export const TRAILS = {
  /** Start search grid (m), the wood-edge density band, and how far water may be (m). */
  grid: 70,
  edgeMin: 0.3,
  edgeMax: 0.65,
  maxReach: 170,
  /** Step (m), the steepest rise taken straight on (m per m), the meander (rad per step), the worn width (m). */
  step: 2,
  steep: 0.3,
  meander: 0.6,
  width: 0.7,
  /** Two trails start at least this far apart (m); at most this many per world. */
  apart: 90,
  max: 28,
  reach: { low: 0, medium: 120, high: 180, ultra: 240 } as Readonly<Record<string, number>>,
} as const;

export interface Trail {
  /** the walked line, from the wood's edge to the water, every `step` m; `on` false where it is not drawn (road, keep) */
  pts: { x: number; z: number; on: boolean }[];
  /** 'river' id or 'lake' */
  to: string;
}

function nearestWater(env: WildEnv, x: number, z: number): { x: number; z: number; d: number; to: string; r: number } | null {
  let best: { x: number; z: number; d: number; to: string; r: number } | null = null;
  for (const r of env.rivers) for (const p of r.pts) {
    const d = Math.hypot(p.x - x, p.z - z);
    if (!best || d < best.d) best = { x: p.x, z: p.z, d, to: r.id, r: r.width / 2 };
  }
  return best;
}

export function gameTrails(env: WildEnv, seed: number): Trail[] {
  const out: Trail[] = [];
  if (!env.density) return out;
  const half = 960;
  const starts: { x: number; z: number; u: number }[] = [];
  for (let gx = -half; gx <= half; gx += TRAILS.grid) for (let gz = -half; gz <= half; gz += TRAILS.grid) {
    const x = gx + (hash01(`${seed}:t`, gx * 7 + gz) - 0.5) * TRAILS.grid * 0.6, z = gz + (hash01(`${seed}:t`, gx * 7 + gz + 3) - 0.5) * TRAILS.grid * 0.6;
    const d = env.density(x, z);
    if (d < TRAILS.edgeMin || d > TRAILS.edgeMax || !env.ok(x, z)) continue;
    starts.push({ x, z, u: hash01(`${seed}:t`, gx * 13 + gz * 3 + 5) });
  }
  starts.sort((a, b) => a.u - b.u);
  for (const s0 of starts) {
    if (out.length >= TRAILS.max) break;
    if (out.some((t) => Math.hypot(t.pts[0]!.x - s0.x, t.pts[0]!.z - s0.z) < TRAILS.apart)) continue;
    const w = nearestWater(env, s0.x, s0.z);
    if (!w || w.d > TRAILS.maxReach) continue;
    const pts: Trail['pts'] = [];
    let x = s0.x, z = s0.z, reached = false, to = w.to;
    let a = Math.atan2(w.z - z, w.x - x);
    const maxSteps = Math.ceil((TRAILS.maxReach * 1.6) / TRAILS.step);
    for (let i = 0; i < maxSteps; i++) {
      const drawn = !env.road(x, z) && !env.keep.some((k) => Math.hypot(k.x - x, k.z - z) < k.r) && !env.blocked?.(x, z);
      pts.push({ x, z, on: drawn });
      if (env.inLake?.(x, z)) { reached = true; to = 'lake'; break; }
      const wn = nearestWater(env, x, z)!;
      if (wn.d < wn.r + 1) { reached = true; to = wn.to; break; }
      // head for the water, bend round steep ground, meander a little
      const want = Math.atan2(wn.z - z, wn.x - x);
      let da = want - a;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      a += Math.max(-0.5, Math.min(0.5, da)) + (hash01(`${seed}:m`, Math.round(x) * 31 + Math.round(z)) - 0.5) * TRAILS.meander;
      let nx = x + Math.cos(a) * TRAILS.step, nz = z + Math.sin(a) * TRAILS.step;
      const rise = Math.abs(env.height(nx, nz) - env.height(x, z)) / TRAILS.step;
      if (rise > TRAILS.steep) {
        for (const turn of [0.5, -0.5, 1, -1]) {
          const tx = x + Math.cos(a + turn) * TRAILS.step, tz = z + Math.sin(a + turn) * TRAILS.step;
          if (Math.abs(env.height(tx, tz) - env.height(x, z)) / TRAILS.step <= TRAILS.steep) { a += turn; nx = tx; nz = tz; break; }
        }
      }
      x = nx;
      z = nz;
    }
    if (reached && pts.length >= 8 && pts.filter((p) => p.on).length >= pts.length * 0.6) out.push({ pts, to });
  }
  return out;
}

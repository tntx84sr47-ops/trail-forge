/**
 * GFX-SPRINGS — pure placement (no three.js) for the springs of a v2 Moontrail world. Water that soaks into a hill comes
 * out again where the slope eases: real springs rise along the foot of a steeper slope (the «spring line»). Each spring
 * is a small clear pool ringed by stones, and its overflow runs away as a rill down the fall line, a hand's width at the
 * pool and wider further down, until it reaches a river or the lake or soaks away into the flat ground. Deterministic
 * per world (seed, cell); decorative only (walk-through), clear of roads, the camp and every keep circle.
 */
import type { MarshEnv } from './marsh-model.ts';
import { waterNear } from './marsh-model.ts';

export interface SpringEnv extends MarshEnv {
  /** wood density 0..1 (region-trees densityAt) */
  density(x: number, z: number): number;
}

export const SPRING = {
  /** One candidate per cell (m), kept with this chance. */
  cell: 80,
  chance: 0.42,
  /** The spring itself on easing ground (degrees) below a steeper slope `upRun` m uphill. */
  atMin: 2,
  atMax: 12,
  upRun: 14,
  upMin: 9,
  /** Tries per cell for such a spot. */
  tries: 12,
  /** At least this far from water (m) and this high above it, at most this high (m). */
  waterGap: 12,
  aboveWater: 1.5,
  maxHeight: 175,
  campClear: 45,
  /** Pool radius range (m) and ring stones. */
  rMin: 0.9,
  rMax: 1.6,
  stones: 11,
  /** The rill: step (m), length cap (m), widths (m), and where it ends. */
  step: 1.2,
  maxLen: 70,
  w0: 0.22,
  w1: 0.55,
  /** It soaks away where the ground is flatter than this (degrees) for `soak` steps running. */
  flat: 1.4,
  soak: 4,
  /** It reaches water within this many metres. */
  reach: 1.5,
  /** Drawn within this many metres of the camera, per graphics quality (0 = off). */
  view: { low: 0, medium: 110, high: 160, ultra: 220 } as Readonly<Record<string, number>>,
} as const;

export const springsOn = (search: string): boolean => new URLSearchParams(search).get('springs') !== '0';

export interface Spring {
  x: number;
  z: number;
  r: number;
  /** ring stones round the pool */
  stones: { x: number; z: number; s: number; yaw: number }[];
  /** the rill from the pool's lip down to its end, with its width */
  rill: { x: number; z: number; w: number }[];
  /** how it ends */
  end: 'water' | 'soak' | 'long';
}

function hash01(a: number, b: number, c: number, d: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1) ^ Math.imul(d | 0, 0x85ebca77);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** Slope (degrees) and the unit downhill direction at (x, z), from heights 1 m round. */
export function fall(env: { height(x: number, z: number): number }, x: number, z: number): { deg: number; dx: number; dz: number } {
  const gx = (env.height(x + 1, z) - env.height(x - 1, z)) / 2, gz = (env.height(x, z + 1) - env.height(x, z - 1)) / 2;
  const g = Math.hypot(gx, gz);
  return { deg: (Math.atan(g) * 180) / Math.PI, dx: g ? -gx / g : 0, dz: g ? -gz / g : 0 };
}

type WaterPts = readonly { x: number; z: number; surface: number; half: number }[];

/** The river sample points waterNear reads (built once per world). */
export function waterPts(env: MarshEnv): WaterPts {
  return env.rivers.flatMap((r) => r.pts.map((p) => ({ x: p.x, z: p.z, surface: p.surface, half: r.width / 2 })));
}

function clearAt(env: SpringEnv, x: number, z: number, r: number): boolean {
  if (!env.ok(x, z) || env.blocked(x, z) || env.road(x, z)) return false;
  return !env.keep.some((k) => Math.hypot(k.x - x, k.z - z) < k.r + r);
}

/** The spring of cell (cx, cz), or null. */
export function cellSpring(env: SpringEnv, seed: number, cx: number, cz: number, water: WaterPts): Spring | null {
  const H = (k: number) => hash01(seed, cx, cz, 4400 + k);
  if (H(0) > SPRING.chance) return null;
  // try a few spots in the cell for one at the foot of a steeper slope
  for (let t = 0; t < SPRING.tries; t++) {
    const x = (cx + 0.1 + 0.8 * H(1 + t * 2)) * SPRING.cell, z = (cz + 0.1 + 0.8 * H(2 + t * 2)) * SPRING.cell;
    const here = fall(env, x, z);
    if (here.deg < SPRING.atMin || here.deg > SPRING.atMax) continue;
    const ux = x - here.dx * SPRING.upRun, uz = z - here.dz * SPRING.upRun;
    if (fall(env, ux, uz).deg < SPRING.upMin) continue;
    const y = env.height(x, z);
    if (y > SPRING.maxHeight) continue;
    if (Math.hypot(x - env.camp.x, z - env.camp.z) < SPRING.campClear) continue;
    const w = waterNear(env, x, z, water);
    if (w && (w.d < SPRING.waterGap || y < w.level + SPRING.aboveWater)) continue;
    const r = SPRING.rMin + (SPRING.rMax - SPRING.rMin) * H(20);
    if (!clearAt(env, x, z, r + 1)) continue;
    // the rill: from the pool's downhill lip down the fall line
    const rill: Spring['rill'] = [];
    let px = x + here.dx * r, pz = z + here.dz * r, len = 0, flat = 0;
    let end: Spring['end'] = 'long';
    while (len < SPRING.maxLen) {
      const f = fall(env, px, pz);
      rill.push({ x: px, z: pz, w: 0 });
      const wn = waterNear(env, px, pz, water);
      if (wn && wn.d < SPRING.reach) { end = 'water'; break; }
      flat = f.deg < SPRING.flat ? flat + 1 : 0;
      if (flat >= SPRING.soak) { end = 'soak'; break; }
      if (!clearAt(env, px, pz, 0.3)) { end = 'soak'; break; }
      // a little wander, like water finding its way between tufts
      const wob = Math.sin(len * 0.45 + H(30) * 6) * 0.3;
      const dx = f.dx + f.dz * wob, dz = f.dz - f.dx * wob, l = Math.hypot(dx, dz) || 1;
      if (f.deg < 0.2) { end = 'soak'; break; } // a hollow: it pools and soaks
      const nx = px + (dx / l) * SPRING.step, nz = pz + (dz / l) * SPRING.step;
      // water never climbs: where the next step would rise, it soaks away here
      if (env.height(nx, nz) > env.height(px, pz) + 0.005) { end = 'soak'; break; }
      px = nx; pz = nz;
      len += SPRING.step;
    }
    if (rill.length < 4) continue;
    rill.forEach((p, i) => { p.w = SPRING.w0 + (SPRING.w1 - SPRING.w0) * Math.min(1, i / 30); });
    const stones: Spring['stones'] = [];
    for (let k = 0; k < SPRING.stones; k++) {
      const a = (k / SPRING.stones) * Math.PI * 2 + H(40 + k) * 0.5;
      // leave the lip open where the rill runs out
      const lip = Math.atan2(here.dx, here.dz);
      if (Math.abs(Math.atan2(Math.sin(a - lip), Math.cos(a - lip))) < 0.45) continue;
      const rr = r + 0.12 + 0.15 * H(60 + k);
      stones.push({ x: x + Math.sin(a) * rr, z: z + Math.cos(a) * rr, s: 0.26 + 0.22 * H(80 + k), yaw: H(100 + k) * Math.PI * 2 });
    }
    return { x, z, r, stones, rill, end };
  }
  return null;
}

/** Every spring of the world. */
export function springs(env: SpringEnv, seed: number, half = 980): Spring[] {
  const water = waterPts(env);
  const out: Spring[] = [];
  const n = Math.ceil(half / SPRING.cell);
  for (let cx = -n; cx < n; cx++) for (let cz = -n; cz < n; cz++) {
    const s = cellSpring(env, seed, cx, cz, water);
    if (s) out.push(s);
  }
  return out;
}

// ---- S2: what grows round a spring ----

export type SpringPlantKind = 'marigold' | 'fern';

export const PLANTS = {
  /** Marigolds round the rim and along the rill's first `rillRun` m, ferns on the bank above the pool. */
  marigolds: 7,
  rillRun: 9,
  ferns: 5,
  /** Plants keep this far off the water's middle line (m) and off the ring stones. */
  waterClear: 0.25,
} as const;

export interface SpringPlant {
  kind: SpringPlantKind;
  x: number;
  z: number;
  yaw: number;
  s: number;
}

/** The plants of one spring (deterministic from its position). */
export function springPlants(sp: Spring, seed: number): SpringPlant[] {
  const out: SpringPlant[] = [];
  const kx = Math.round(sp.x * 10), kz = Math.round(sp.z * 10);
  const H = (k: number) => hash01(seed, kx, kz, 7700 + k);
  const lip = Math.atan2(sp.rill[0]!.x - sp.x, sp.rill[0]!.z - sp.z);
  const free = (x: number, z: number) =>
    Math.hypot(x - sp.x, z - sp.z) > sp.r + 0.15 &&
    !sp.stones.some((st) => Math.hypot(st.x - x, st.z - z) < st.s + 0.15) && !out.some((o) => Math.hypot(o.x - x, o.z - z) < 0.35);
  // ferns: on the bank above the pool (the side away from the lip), in its shade and seep
  for (let k = 0; k < PLANTS.ferns; k++) {
    const a = lip + Math.PI + (H(k * 3) - 0.5) * 2.2, rr = sp.r + 0.55 + 0.7 * H(k * 3 + 1);
    const x = sp.x + Math.sin(a) * rr, z = sp.z + Math.cos(a) * rr;
    if (free(x, z)) out.push({ kind: 'fern', x, z, yaw: H(k * 3 + 2) * Math.PI * 2, s: 0.8 + 0.4 * H(50 + k) });
  }
  // marigolds: round the rim, then on the rill's wet banks
  for (let k = 0; k < PLANTS.marigolds; k++) {
    let x: number, z: number;
    if (k < 4) {
      const a = H(100 + k) * Math.PI * 2, rr = sp.r + 0.25 + 0.3 * H(110 + k);
      x = sp.x + Math.sin(a) * rr; z = sp.z + Math.cos(a) * rr;
    } else {
      const i = Math.min(sp.rill.length - 2, Math.floor(H(120 + k) * (PLANTS.rillRun / SPRING.step)));
      const p = sp.rill[i]!, q = sp.rill[i + 1]!;
      const tx = q.x - p.x, tz = q.z - p.z, l = Math.hypot(tx, tz) || 1;
      const side = H(130 + k) < 0.5 ? -1 : 1, off = p.w * 0.5 + PLANTS.waterClear + 0.25 * H(140 + k);
      x = p.x + (-tz / l) * off * side; z = p.z + (tx / l) * off * side;
    }
    if (free(x, z)) out.push({ kind: 'marigold', x, z, yaw: H(150 + k) * Math.PI * 2, s: 0.8 + 0.4 * H(160 + k) });
  }
  return out;
}

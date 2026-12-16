/**
 * GFX-RIVERWORKS — pure placement (no three.js) for the people's work on the v2 Moontrail rivers. R1: a watermill on
 * each river where it passes nearest a village — the mill house on the dry bank (stone below, timber and a shingle roof
 * above), its undershot wheel turning in the stream against the bank, the wheel pit's stone walls. Deterministic per
 * world (river id, sample index); decorative only: no collision, nothing saved. Clear of bridges, roads, the worked
 * ground, every keep circle, the washing places and the circles to avoid.
 *
 * Frame of a mill (partAt from woodcraft-model): the origin is the bank's edge, +z points out over the water (toward
 * the river's middle), x runs along the bank; `flow` is +1 when the water runs toward +x, −1 toward −x.
 */
import { partAt, type WashEnv } from './woodcraft-model.ts';

export const MILL = {
  /** Only reaches within this far of a village's centre (m). */
  maxFromVillage: 280,
  /** The bank above the water: high enough for a house, low enough for the wheel (m). */
  bankMin: 0.3,
  bankMax: 2.6,
  /** The frame's origin: this far up the bank from the water's edge (m). */
  edge: 1,
  /** Clear of a bridge and of a washing place by this much (m). */
  bridgeClear: 30,
  washClear: 25,
  /** The mill house: its centre back from the bank's edge, its size along x / z (m). */
  house: { z: -5.2, w: 7, d: 5.4 },
  /** The house's ground may vary this much over its footprint (m). */
  relief: 1.6,
  /** The wheel: its axle's place in the frame (x along the bank, z out over the water) and its radius (m). */
  wheel: { x: 0.5, z: 1.7, r: 2.1, w: 1.0 },
  /** One per river; tried at this many samples, nearest a village first. */
  tries: 60,
  reach: { low: 0, medium: 150, high: 210, ultra: 270 } as Readonly<Record<string, number>>,
} as const;

export const riverworksOn = (search: string): boolean => new URLSearchParams(search).get('riverworks') !== '0';

export interface Mill {
  river: string;
  village: string;
  x: number;
  z: number;
  yaw: number;
  /** +1: the water runs toward the frame's +x, −1 toward −x (the wheel turns with it) */
  flow: number;
  surface: number;
  /** the ground at the house (its lowest corner: the stone base stands from there) */
  ground: number;
  tint: number;
}

function hash01(a: number, b: number, c: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

function strHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h | 0;
}

/** The house's corners and middle in the frame. */
export function houseParts(): [number, number][] {
  const { z, w, d } = MILL.house;
  return [[0, z], [-w / 2, z - d / 2], [w / 2, z - d / 2], [-w / 2, z + d / 2], [w / 2, z + d / 2]];
}

/** R1: one watermill per river, where it runs nearest a village, on that village's bank. */
export function mills(env: WashEnv, seed: number, avoid: readonly { x: number; z: number; r?: number }[] = []): Mill[] {
  const out: Mill[] = [];
  for (const r of env.rivers) {
    const cand: { i: number; d: number; v: (typeof env.villages)[number] }[] = [];
    r.pts.forEach((p, i) => {
      if (i < 2 || i > r.pts.length - 3) return;
      for (const v of env.villages) {
        const d = Math.hypot(p.x - v.x, p.z - v.z);
        if (d <= MILL.maxFromVillage && d > v.r + 15) cand.push({ i, d, v });
      }
    });
    cand.sort((a, b) => a.d - b.d);
    for (const { i, v } of cand.slice(0, MILL.tries)) {
      const p = r.pts[i]!, q0 = r.pts[i - 1]!, q1 = r.pts[i + 1]!;
      const tx = q1.x - q0.x, tz = q1.z - q0.z, tl = Math.hypot(tx, tz) || 1;
      let nx = -tz / tl, nz = tx / tl;
      if ((v.x - p.x) * nx + (v.z - p.z) * nz < 0) { nx = -nx; nz = -nz; }
      const half = r.width / 2;
      // the carved bank rises ~0.7 m in its first metre: the mill's edge stands a metre up it
      const bx = p.x + nx * (half + MILL.edge), bz = p.z + nz * (half + MILL.edge);
      const bank = env.height(bx, bz) - p.surface;
      if (bank < MILL.bankMin || bank > MILL.bankMax) continue;
      if (env.bridges.some((b) => Math.hypot(b.x - bx, b.z - bz) < MILL.bridgeClear)) continue;
      if (avoid.some((o) => Math.hypot(o.x - bx, o.z - bz) < (o.r ?? 0) + MILL.washClear)) continue;
      if (env.lake && Math.hypot(bx - env.lake.x, bz - env.lake.z) < (env.lake.bank(Math.atan2(bz - env.lake.z, bx - env.lake.x)) ?? 0) + 20) continue;
      const yaw = Math.atan2(-nx, -nz);
      const frame = { x: bx, z: bz, yaw };
      const hp = houseParts().map(([lx, lz]) => partAt(frame, lx, lz));
      if (hp.some((q) => env.road(q.x, q.z) || (env.blocked?.(q.x, q.z) ?? false))) continue;
      if ([...hp, { x: bx, z: bz }].some((q) => env.keep.some((k) => Math.hypot(k.x - q.x, k.z - q.z) < k.r + 2))) continue;
      const hs = hp.map((q) => env.height(q.x, q.z));
      if (Math.min(...hs) < p.surface + 0.3 || Math.max(...hs) - Math.min(...hs) > MILL.relief) continue;
      // the frame's +x along the flow (q0 → q1)?
      const ax = Math.cos(yaw), az = -Math.sin(yaw);
      const flow = tx * ax + tz * az >= 0 ? 1 : -1;
      out.push({ river: r.id, village: v.id, x: bx, z: bz, yaw, flow, surface: p.surface, ground: Math.min(...hs), tint: hash01(seed, strHash(r.id), 31) });
      break;
    }
  }
  return out;
}

// ==== R2: stepping-stone fords ====
export const FORD = {
  /** Only rivers this narrow (m) and reaches within this far of a village (m). */
  maxWidth: 6,
  maxFromVillage: 300,
  /** Both banks, a metre up from the water, at most this high above it (an easy step down and up). */
  bankMax: 1.3,
  /** Per river; at least this far apart along it and from a bridge / a mill / a washing place (m). */
  perRiver: 2,
  gap: 120,
  bridgeClear: 60,
  siteClear: 35,
  /** One stone every `step` m across, from `margin` m before one edge to `margin` m past the other. */
  step: 0.9,
  margin: 0.3,
  /** The trodden path up each bank (m). */
  path: 5,
  tries: 90,
  salt: 3301,
} as const;

export interface Ford {
  river: string;
  village: string;
  /** the river's middle */
  x: number;
  z: number;
  /** across the river: the frame's +z runs from one bank to the other; x runs downstream */
  yaw: number;
  surface: number;
  width: number;
  stones: { x: number; z: number; s: number; rot: number }[];
}

/** R2: stepping-stone fords across the narrow rivers near the villages, where both banks are low and no road crosses. */
export function fords(env: WashEnv, seed: number, avoid: readonly { x: number; z: number; r?: number }[] = []): Ford[] {
  const out: Ford[] = [];
  for (const r of env.rivers) {
    if (r.width > FORD.maxWidth) continue;
    const cand: { i: number; d: number; v: (typeof env.villages)[number] }[] = [];
    r.pts.forEach((p, i) => {
      if (i < 2 || i > r.pts.length - 3) return;
      for (const v of env.villages) {
        const d = Math.hypot(p.x - v.x, p.z - v.z);
        if (d <= FORD.maxFromVillage && d > v.r + 10) cand.push({ i, d: d + hash01(seed, strHash(r.id) ^ FORD.salt, i) * 60, v });
      }
    });
    cand.sort((a, b) => a.d - b.d);
    let got = 0;
    for (const { i, v } of cand.slice(0, FORD.tries)) {
      if (got >= FORD.perRiver) break;
      const p = r.pts[i]!, q0 = r.pts[i - 1]!, q1 = r.pts[i + 1]!;
      if (out.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < FORD.gap)) continue;
      if (env.bridges.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < FORD.bridgeClear)) continue;
      if (avoid.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < (o.r ?? 0) + FORD.siteClear)) continue;
      const tx = q1.x - q0.x, tz = q1.z - q0.z, tl = Math.hypot(tx, tz) || 1;
      const nx = -tz / tl, nz = tx / tl;
      const half = r.width / 2;
      let good = true;
      for (const sgn of [-1, 1]) {
        const e1 = { x: p.x + nx * sgn * (half + 1), z: p.z + nz * sgn * (half + 1) };
        const bank = env.height(e1.x, e1.z) - p.surface;
        if (bank < 0.15 || bank > FORD.bankMax) good = false;
        for (let k = 1; k <= FORD.path; k += 2) {
          const q = { x: p.x + nx * sgn * (half + k), z: p.z + nz * sgn * (half + k) };
          if (env.road(q.x, q.z) || (env.blocked?.(q.x, q.z) ?? false) || env.keep.some((c) => Math.hypot(c.x - q.x, c.z - q.z) < c.r + 1)) good = false;
        }
      }
      if (!good || env.road(p.x, p.z)) continue;
      // +z across from the −n bank to the +n bank; x = (cos yaw, −sin yaw) runs downstream
      let yaw = Math.atan2(nx, nz);
      if (tx * Math.cos(yaw) - tz * Math.sin(yaw) < 0) yaw = Math.atan2(-nx, -nz);
      const f: Ford = { river: r.id, village: v.id, x: p.x, z: p.z, yaw, surface: p.surface, width: r.width, stones: [] };
      const span = half + FORD.margin;
      const n = Math.max(3, Math.round((2 * span) / FORD.step));
      for (let k = 0; k <= n; k++) {
        const lz = -span + (2 * span * k) / n;
        const lx = (hash01(seed, strHash(r.id) + i, k * 3 + 1) - 0.5) * 0.45;
        const q = partAt(f, lx, lz);
        f.stones.push({ x: q.x, z: q.z, s: 0.85 + 0.35 * hash01(seed, strHash(r.id) + i, k * 3 + 2), rot: hash01(seed, strHash(r.id) + i, k * 3 + 3) * 6.283 });
      }
      out.push(f);
      got++;
    }
  }
  return out;
}

// ==== R3: fish weirs ====
export const WEIR = {
  /** Only slow, lowland water: a river falling at most this much per metre, and reaches near a village (m). */
  maxGrade: 0.02,
  maxFromVillage: 420,
  /** The V's apex points downstream this far past the middle of the river's width (as a share of the width). */
  depth: 0.7,
  /** One wattle panel per `panel` m along each arm. */
  panel: 1.5,
  perRiver: 1,
  bridgeClear: 50,
  siteClear: 40,
  tries: 80,
  salt: 5519,
} as const;

export interface Weir {
  river: string;
  village: string;
  /** the river's middle where the arms start (upstream end) */
  x: number;
  z: number;
  /** the frame's +x runs downstream, +z across */
  yaw: number;
  surface: number;
  width: number;
  /** the panels along the two arms (world), and the basket trap at the apex */
  panels: { x: number; z: number; yaw: number; len: number }[];
  trap: { x: number; z: number; yaw: number };
}

/** R3: a fish weir on a slow river near a village: a V of wattle across the water, apex downstream, a basket trap in it. */
export function weirs(env: WashEnv, seed: number, avoid: readonly { x: number; z: number; r?: number }[] = []): Weir[] {
  const out: Weir[] = [];
  for (const r of env.rivers) {
    const cand: { i: number; d: number; v: (typeof env.villages)[number] }[] = [];
    r.pts.forEach((p, i) => {
      if (i < 3 || i > r.pts.length - 4) return;
      const ds = Math.hypot(r.pts[i + 2]!.x - r.pts[i - 2]!.x, r.pts[i + 2]!.z - r.pts[i - 2]!.z) || 1;
      if ((r.pts[i - 2]!.surface - r.pts[i + 2]!.surface) / ds > WEIR.maxGrade) return;
      for (const v of env.villages) {
        const d = Math.hypot(p.x - v.x, p.z - v.z);
        if (d <= WEIR.maxFromVillage && d > v.r + 10) cand.push({ i, d: d + hash01(seed, strHash(r.id) ^ WEIR.salt, i) * 80, v });
      }
    });
    cand.sort((a, b) => a.d - b.d);
    let got = 0;
    for (const { i, v } of cand.slice(0, WEIR.tries)) {
      if (got >= WEIR.perRiver) break;
      const p = r.pts[i]!, q0 = r.pts[i - 1]!, q1 = r.pts[i + 1]!;
      if (env.bridges.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < WEIR.bridgeClear)) continue;
      if (avoid.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < (o.r ?? 0) + WEIR.siteClear)) continue;
      if (env.road(p.x, p.z) || env.keep.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < c.r + 4)) continue;
      if (env.lake && Math.hypot(p.x - env.lake.x, p.z - env.lake.z) < (env.lake.bank(Math.atan2(p.z - env.lake.z, p.x - env.lake.x)) ?? 0) + 30) continue;
      const tx = q1.x - q0.x, tz = q1.z - q0.z;
      // the frame's +x downstream: x = (cos yaw, −sin yaw) = t̂
      const yaw = Math.atan2(-tz, tx);
      const f = { x: p.x, z: p.z, yaw };
      const half = r.width / 2, apexX = r.width * WEIR.depth;
      const w: Weir = { river: r.id, village: v.id, x: p.x, z: p.z, yaw, surface: p.surface, width: r.width, panels: [], trap: { ...partAt(f, apexX + 0.6, 0), yaw } };
      for (const sgn of [-1, 1]) {
        // from a little into the bank down to the apex, leaving a gap for the trap's mouth
        const a = { x: -0.3, z: sgn * (half + 0.4) }, b = { x: apexX, z: sgn * 0.35 };
        const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(2, Math.round(L / WEIR.panel));
        for (let k = 0; k < n; k++) {
          const t = (k + 0.5) / n;
          const c = partAt(f, a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t);
          const e0 = partAt(f, a.x, a.z), e1 = partAt(f, b.x, b.z);
          w.panels.push({ x: c.x, z: c.z, yaw: Math.atan2(e1.x - e0.x, e1.z - e0.z), len: L / n });
        }
      }
      out.push(w);
      got++;
    }
  }
  return out;
}

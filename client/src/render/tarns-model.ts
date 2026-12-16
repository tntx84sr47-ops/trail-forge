/**
 * GFX-TARNS (LIVEOPS): mountain tarns on the v2 high ground (pure, no three.js; render/tarns.ts and the tests use it).
 * A tarn lies where the high ground holds a closed hollow: a grid over the play square walks downhill from every high
 * point to a hollow's floor, and the hollow holds water up to its spill level (the lowest of the highest ground along
 * 32 rays out to TARN.rim m), with the shore where the ground rises to that level. T1: corrie tarns, the water dark and
 * deep (the sky in it), a pale gravel and scree shore, boulders half in the water, a stony lip where it spills out.
 * Kept off the roads, the rivers, the villages, the camp, every keep circle and each other; at most TARN.cap a world.
 * T2: the boggy margin on the flat side (sedge tussocks and cotton grass where the ground rises slowly from the water,
 * none at the outlet) and a pair of ducks out on the bigger tarns.
 */
import { hash01 } from './woodfloor-model.ts';
import { partAt } from './woodcraft-model.ts';

export interface TarnEnv {
  height(x: number, z: number): number;
  /** inside the play square, off roads, river banks and the lake */
  ok(x: number, z: number): boolean;
  region(x: number, z: number): string;
  camp: { x: number; z: number };
  keep: readonly { x: number; z: number; r: number }[];
  villages: readonly { x: number; z: number; r: number }[];
}

export const TARN = {
  /** Grid step of the search (m) over ±half: a multiple of the stride, so every walk stays on one lattice. */
  step: 18,
  half: 960,
  /** Only from this height (m) up: the high ground. */
  minY: 40,
  /** Rays round a hollow and how far out its rim is looked for (m). */
  rays: 32,
  rim: 60,
  /** A hollow holds a tarn when its spill level is this far over the floor (m)… */
  depth: 0.3,
  /** …and the water's mean radius lies in this range (m). */
  r: [5, 32] as readonly [number, number],
  /** Downhill strides (m, on the lattice) and at most this many; the floor is then found to 1 m by floorOf. */
  stride: 6,
  strides: 80,
  /** Kept off the camp, a village's edge, other tarns (m beyond the shore). */
  campClear: 150,
  villageClear: 60,
  gap: 40,
  cap: 6,
  /** Scree and gravel round the shore (m out from the water). */
  shore: 2.2,
  /** Drawn within this (m) per quality. */
  reach: { software: 0, low: 320, medium: 460, high: 620, ultra: 800 } as Record<string, number>,
};

export const tarnsOn = (search: string): boolean => new URLSearchParams(search).get('tarns') !== '0';

export interface Tarn {
  x: number; z: number;
  /** the frame's yaw: +z points at the outlet (where the water spills) */
  yaw: number;
  /** mean radius (m), the water's level (m), the floor's depth under it (m) */
  r: number; level: number; depth: number;
  /** the shore's radius along TARN.rays directions in the frame (ray i at θ = i/rays·2π, 0 = +z = the outlet) */
  radii: number[];
  tint: number;
}

/** The water's radius at angle θ (rad, in the tarn's frame, 0 = +z). */
export function tarnShoreR(t: Pick<Tarn, 'radii'>, theta: number): number {
  const n = t.radii.length, u = ((((theta / (Math.PI * 2)) % 1) + 1) % 1) * n, i = Math.floor(u) % n, f = u - Math.floor(u);
  return t.radii[i]! * (1 - f) + t.radii[(i + 1) % n]! * f;
}

/** Walks downhill from (x, z) to a hollow's floor; null when it leaves the play ground. */
export function floorOf(env: TarnEnv, x: number, z: number, S = 1): { x: number; z: number } | null {
  for (let n = 0; n < TARN.strides; n++) {
    let bx = x, bz = z, by = env.height(x, z);
    for (let i = 0; i < 8; i++) {
      const t = (i / 8) * Math.PI * 2, px = x + Math.sin(t) * S, pz = z + Math.cos(t) * S, y = env.height(px, pz);
      if (y < by - 0.002) { bx = px; bz = pz; by = y; }
    }
    if (bx === x && bz === z) return { x, z };
    x = bx;
    z = bz;
    if (Math.abs(x) > TARN.half || Math.abs(z) > TARN.half) return null;
  }
  return null;
}

/** The tarn a hollow at (x, z) holds, or null (too shallow, too small or big, spilling past the rim, bad ground). */
export function hollowTarn(env: TarnEnv, x: number, z: number, tint = 0): Tarn | null {
  const N = TARN.rays, y0 = env.height(x, z);
  let spill = Infinity, out = 0;
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2;
    let top = -Infinity;
    for (let d = 1; d <= TARN.rim; d += 1) top = Math.max(top, env.height(x + Math.sin(t) * d, z + Math.cos(t) * d));
    if (top < spill) { spill = top; out = t; }
  }
  const level = spill - 0.05;
  if (level - y0 < TARN.depth) return null;
  const radii: number[] = [];
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2 + out;
    let r = -1;
    for (let d = 0.5; d <= TARN.rim; d += 0.5) {
      const px = x + Math.sin(t) * d, pz = z + Math.cos(t) * d;
      if (env.height(px, pz) >= level) { r = d; break; }
      if (!env.ok(px, pz)) return null;
    }
    if (r < 0) return null;
    radii.push(r);
  }
  const mean = radii.reduce((a, b) => a + b, 0) / N;
  if (mean < TARN.r[0] || mean > TARN.r[1]) return null;
  // the shore and the scree round it on good ground too
  for (let i = 0; i < N; i += 2) {
    const t = (i / N) * Math.PI * 2 + out, d = radii[i]! + TARN.shore;
    if (!env.ok(x + Math.sin(t) * d, z + Math.cos(t) * d)) return null;
  }
  return { x, z, yaw: out, r: mean, level, depth: level - y0, radii, tint };
}

function clearOf(env: TarnEnv, t: Tarn, taken: readonly Tarn[]): boolean {
  const R = Math.max(...t.radii) + TARN.shore;
  if (Math.hypot(t.x - env.camp.x, t.z - env.camp.z) < TARN.campClear + R) return false;
  if (env.villages.some((v) => Math.hypot(v.x - t.x, v.z - t.z) < v.r + TARN.villageClear + R)) return false;
  if (env.keep.some((k) => Math.hypot(k.x - t.x, k.z - t.z) < k.r + R)) return false;
  return !taken.some((q) => Math.hypot(q.x - t.x, q.z - t.z) < Math.max(...q.radii) + R + TARN.gap);
}

/**
 * The floors of the high ground's hollows: from every grid point at least TARN.minY high, a walk to the lowest of its
 * 8 lattice neighbours until none is lower. Walks meet: every lattice point remembers where its walk ended, so each
 * slope is walked once.
 */
export function hollowFloors(env: TarnEnv): { x: number; z: number }[] {
  const S = TARN.stride, L = Math.round(TARN.half / S);
  const hs = new Map<number, number>();
  const key = (i: number, j: number) => (i + L + 1) * (2 * L + 3) + (j + L + 1);
  const hAt = (i: number, j: number) => {
    const k = key(i, j);
    let y = hs.get(k);
    if (y === undefined) hs.set(k, (y = env.height(i * S, j * S)));
    return y;
  };
  const end = new Map<number, number>(); // lattice point → the floor its walk reaches (-1: leaves the square)
  const floors = new Set<number>();
  const G = Math.round(TARN.step / S);
  for (let gi = -L; gi <= L; gi += G) for (let gj = -L; gj <= L; gj += G) {
    if (hAt(gi, gj) < TARN.minY) continue;
    const path: number[] = [];
    let i = gi, j = gj, res = -2;
    for (let n = 0; n < TARN.strides && res === -2; n++) {
      const k = key(i, j);
      const known = end.get(k);
      if (known !== undefined) { res = known; break; }
      path.push(k);
      let bi = i, bj = j, by = hAt(i, j);
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        if (!di && !dj) continue;
        const ni = i + di, nj = j + dj;
        if (Math.abs(ni) > L || Math.abs(nj) > L) continue;
        const y = hAt(ni, nj);
        if (y < by - 0.002) { bi = ni; bj = nj; by = y; }
      }
      if (bi === i && bj === j) res = k;
      i = bi;
      j = bj;
    }
    if (res === -2) res = -1;
    for (const k of path) end.set(k, res);
    if (res >= 0) floors.add(res);
  }
  const W = 2 * L + 3;
  return [...floors].map((k) => ({ x: (Math.floor(k / W) - L - 1) * S, z: ((k % W) - L - 1) * S }))
    .filter((f) => hAt(f.x / S, f.z / S) >= TARN.minY);
}

/** A cheap first look (8 rays, 3 m steps): could this floor hold TARN.depth of water at all? */
function mayHold(env: TarnEnv, x: number, z: number): boolean {
  const y0 = env.height(x, z);
  let spill = Infinity;
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * Math.PI * 2;
    let top = -Infinity;
    for (let d = 3; d <= TARN.rim; d += 3) top = Math.max(top, env.height(x + Math.sin(t) * d, z + Math.cos(t) * d));
    spill = Math.min(spill, top);
    if (spill - y0 < TARN.depth * 0.5) return false;
  }
  return true;
}

const memo = new Map<string, Tarn[]>();

/**
 * T1: the tarns of a world (computed once per world: the tarn layer and GFX-MIST share one search through a memo keyed
 * by the seed, the camp and the villages and keep circles): the deepest and widest first, at most TARN.cap.
 */
export function tarns(env: TarnEnv, seed: number): Tarn[] {
  const key = `${seed}|${env.camp.x.toFixed(1)},${env.camp.z.toFixed(1)}|${env.villages.map((v) => `${v.x.toFixed(0)},${v.z.toFixed(0)},${v.r}`).join(';')}|${env.keep.length}`;
  const hit = memo.get(key);
  if (hit) return hit;
  const out = findTarns(env, seed);
  if (memo.size > 6) memo.clear();
  memo.set(key, out);
  return out;
}

function findTarns(env: TarnEnv, seed: number): Tarn[] {
  const cand: Tarn[] = [];
  const seen = new Set<string>();
  for (const c of hollowFloors(env)) {
    const f = floorOf(env, c.x, c.z);
    if (!f) continue;
    const k = `${Math.round(f.x / 4)},${Math.round(f.z / 4)}`;
    if (seen.has(k)) continue;
    seen.add(k);
    if (!env.ok(f.x, f.z) || !mayHold(env, f.x, f.z)) continue;
    const t = hollowTarn(env, f.x, f.z, hash01(seed, Math.round(f.x), Math.round(f.z), 71));
    if (t) cand.push(t);
  }
  cand.sort((a, b) => b.depth * b.r - a.depth * a.r || a.x - b.x || a.z - b.z);
  const out: Tarn[] = [];
  for (const t of cand) {
    if (out.length >= TARN.cap) break;
    if (clearOf(env, t, out)) out.push(t);
  }
  return out;
}

/** T2: the boggy margin on a tarn's flat side: sedge tussocks and cotton grass where the ground rises slowly from the water. */
export const BOG = {
  /** A shore is boggy where the ground 4 m out rises at most this far over the water (m). */
  flat: 0.6,
  /** The band of the margin, from the water's edge (m; negative = standing in the shallows). */
  band: [-0.5, 3.4] as readonly [number, number],
  /** Plants per metre of fully flat shore. */
  per: 3.2,
  /** Share of the plants that are cotton grass. */
  cotton: 0.35,
  /** At most this many plants per tarn. */
  cap: 110,
  /** A pair of ducks on tarns at least this big (mean radius, m). */
  duckR: 9,
};

export interface BogPlant { kind: 'tussock' | 'cotton'; x: number; z: number; s: number; yaw: number }

/** T2: the margin's plants (world coordinates), none at the outlet's lip. */
export function bogOf(env: TarnEnv, t: Tarn, seed: number): BogPlant[] {
  const N = t.radii.length, out: BogPlant[] = [];
  const k0 = Math.round(t.x * 7 + t.z * 13);
  for (let i = 0; i < N && out.length < BOG.cap; i++) {
    const a = (i / N) * Math.PI * 2;
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.45) continue;
    const r = t.radii[i]!;
    const o = partAt(t, Math.sin(a) * (r + 4), Math.cos(a) * (r + 4));
    const rise = env.height(o.x, o.z) - t.level;
    if (rise > BOG.flat) continue;
    const flat = 1 - Math.max(0, rise) / BOG.flat;
    const n = Math.round(BOG.per * ((2 * Math.PI * r) / N) * flat);
    for (let k = 0; k < n && out.length < BOG.cap; k++) {
      const H = (q: number) => hash01(seed, k0 + i, k, 300 + q);
      const aa = a + (H(0) - 0.5) * ((2 * Math.PI) / N);
      const d = tarnShoreR(t, aa) + BOG.band[0] + (BOG.band[1] - BOG.band[0]) * H(1) ** 1.4;
      const w = partAt(t, Math.sin(aa) * d, Math.cos(aa) * d);
      const cotton = H(2) < BOG.cotton;
      out.push({ kind: cotton ? 'cotton' : 'tussock', x: w.x, z: w.z, s: cotton ? 0.7 + 0.5 * H(3) : 0.45 + 0.45 * H(3), yaw: H(4) * Math.PI * 2 });
    }
  }
  return out;
}

/** T2: a pair of ducks out on a bigger tarn (frame coordinates, inside half its radius toward the open water). */
export function tarnDucksOf(t: Tarn, seed: number): { x: number; z: number; yaw: number }[] {
  if (t.r < BOG.duckR) return [];
  const k0 = Math.round(t.x * 3 + t.z * 5);
  const a = hash01(seed, k0, 1, 410) * Math.PI * 2, d = t.r * (0.2 + 0.3 * hash01(seed, k0, 2, 411));
  const x = Math.sin(a) * d, z = Math.cos(a) * d;
  return [{ x, z, yaw: a }, { x: x + 1.2, z: z + 0.6, yaw: a + 0.4 }];
}

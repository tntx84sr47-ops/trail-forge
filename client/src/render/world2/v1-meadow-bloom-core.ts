/**
 * W150 V1-MEADOW-BLOOM, pure part (no three): (1) the colour of each meadow-ring blade, from a slow world noise in
 * patches (fresh green, dry olive, sun-bleached straw), drier in the dry season; (2) small wildflowers in the ring, in
 * drifts of one kind: ox-eye daisies, buttercups and white clover, fewer in the dry season. Flowers are placed per 1 m
 * world cell from a hash, like the W149 blades, so they never move when the ring is re-laid.
 */
import { hash3, type RingBlade } from './v1-meadow-ring-core';

export type Season = 'wet' | 'dry';

export const V1_BLOOM = {
  /** patch size of the blade colour noise (m) */
  tintM: 9,
  /** blade colour multipliers (over the far meadow's green): fresh, dry olive, sun-bleached straw */
  fresh: [0.92, 1.04, 0.88] as const,
  dry: [1.12, 1.0, 0.62] as const,
  straw: [1.32, 1.18, 0.7] as const,
  /** how much of the meadow is dry / straw by season (noise thresholds: above `dryFrom` dry, above `strawFrom` straw) */
  dryFrom: { wet: 0.68, dry: 0.38 } as Record<Season, number>,
  strawFrom: { wet: 0.9, dry: 0.66 } as Record<Season, number>,
  /** per-blade brightness jitter (±) */
  jitter: 0.08,
  /** flowers: drift size (m), flowers per m² at the heart of a drift by season, share of ground in drifts */
  driftM: 6,
  perM2: { wet: 4, dry: 1.2 } as Record<Season, number>,
  driftFrom: 0.52,
  /** the most flowers drawn */
  max: 3000,
} as const;

/** Smooth 2D value noise 0..1 (cell size 1). */
export function valueNoise(x: number, z: number, seed: number): number {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash3(ix, iz, seed), b = hash3(ix + 1, iz, seed), c = hash3(ix, iz + 1, seed), d = hash3(ix + 1, iz + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Two octaves of value noise, 0..1, patches of about `m` metres. */
export function patchNoise(x: number, z: number, m: number, seed: number): number {
  return (valueNoise(x / m, z / m, seed) * 2 + valueNoise((x / m) * 2.3 + 17.1, (z / m) * 2.3 - 9.4, seed + 3)) / 3;
}

const mix3 = (a: readonly number[], b: readonly number[], t: number): [number, number, number] =>
  [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const ramp = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The colour multiplier of a meadow blade at (x, z) (j 0..1: its own jitter). */
export function bladeTint(x: number, z: number, season: Season, seed: number, j: number): [number, number, number] {
  const B = V1_BLOOM;
  const n = patchNoise(x, z, B.tintM, seed + 501);
  const d0 = B.dryFrom[season], s0 = B.strawFrom[season];
  let c = mix3(B.fresh, B.dry, ramp(d0 - 0.06, d0 + 0.06, n));
  c = mix3(c, B.straw, ramp(s0 - 0.05, s0 + 0.05, n));
  const k = 1 + B.jitter * (2 * j - 1);
  return [c[0] * k, c[1] * k, c[2] * k];
}

export const FLOWER_KINDS = ['daisy', 'buttercup', 'clover'] as const;
export type FlowerKind = (typeof FLOWER_KINDS)[number];
/** Petal colour (the stems and the daisy's yellow eye keep their own), head height (m) and head size by kind. */
export const FLOWER_LOOK: Record<FlowerKind, { petal: [number, number, number]; h: number; s: number }> = {
  daisy: { petal: [1, 1, 0.97], h: 0.34, s: 1 },
  buttercup: { petal: [1, 0.84, 0.12], h: 0.3, s: 0.7 },
  clover: { petal: [0.98, 0.9, 0.92], h: 0.12, s: 0.75 },
};

export interface RingFlower extends RingBlade { kind: FlowerKind }

/** How much flower drift there is at (x, z): 0 outside a drift … 1 at its heart. */
export function driftAt(x: number, z: number, seed: number): number {
  return ramp(V1_BLOOM.driftFrom, 0.85, patchNoise(x, z, V1_BLOOM.driftM, seed + 777));
}

/** The kind of flower a drift at (x, z) is made of (one kind per drift, large patches). */
export function kindAt(x: number, z: number, seed: number): FlowerKind {
  const n = patchNoise(x, z, V1_BLOOM.driftM * 2.5, seed + 913);
  return n < 0.42 ? 'clover' : n < 0.58 ? 'daisy' : 'buttercup';
}

/** The flowers of world cell (cx, cz), before the keep test. */
export function cellFlowers(cx: number, cz: number, seed: number, season: Season): RingFlower[] {
  const k = driftAt(cx + 0.5, cz + 0.5, seed);
  if (k <= 0) return [];
  const want = V1_BLOOM.perM2[season] * k;
  const n = Math.floor(want) + (hash3(cx, cz, seed + 61) < want - Math.floor(want) ? 1 : 0);
  const kind = kindAt(cx + 0.5, cz + 0.5, seed);
  const out: RingFlower[] = [];
  for (let i = 0; i < n; i++) {
    const s = seed + 211 * (i + 1);
    out.push({
      x: cx + hash3(cx, cz, s), z: cz + hash3(cz, cx, s + 5),
      yaw: hash3(cx, cz, s + 9) * Math.PI * 2,
      s: 0.8 + 0.4 * hash3(cx, cz, s + 13),
      h: 0.85 + 0.3 * hash3(cz, cx, s + 17),
      kind,
    });
  }
  return out;
}

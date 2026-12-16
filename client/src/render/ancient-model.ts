/**
 * GFX-ANCIENT — pure placement (no three.js) for the old stones of the v2 Moontrail worlds: what people long before
 * the villages raised on the open high ground and left behind. A1: stone circles (a ring of 9–14 weathered stones,
 * some leaning, one or two fallen, often a taller one at the entrance) and lone standing stones (one, or a pair). A2:
 * round burial mounds (a grassy barrow with a kerb of stones round its foot) and a dolmen (a great capstone resting on
 * three uprights). Sites on open, fairly level ground well away from the villages, the camp and the keep circles,
 * higher ground first (they were built to be seen); each kind capped per world. Deterministic per world (seed);
 * decorative only: no collision, nothing saved.
 *
 * Every monument is a list of stones (position, size, yaw, lean, fallen) plus, for a barrow, its mound.
 */
import type { TreeIndex } from './windthrow-model.ts';
import { hash01 } from './woodfloor-model.ts';
import type { WoodEnv } from './woodcraft-model.ts';

export type AncientKind = 'circle' | 'menhir' | 'barrow' | 'dolmen';

export const ANCIENT = {
  /** World scan: one candidate per cell (m), over ±extent (m). */
  cell: 140,
  extent: 1100,
  /** Kept this far (m) from a village's edge, the camp, a keep circle's edge; two monuments this far apart. */
  villageClear: 200,
  campClear: 160,
  keepClear: 25,
  gap: 110,
  /** Ground: at most this slope (deg) and relief (m) over the site's footprint; below the snow. */
  maxSlope: 9,
  relief: 1.4,
  maxY: 128,
  /** No standing tree within the footprint + this (m); the wood density at most this (open country). */
  treeClear: 3,
  maxDensity: 0.75,
  /** Per world at most this many of each. */
  cap: { circle: 3, menhir: 5, barrow: 4, dolmen: 2 } as Readonly<Record<AncientKind, number>>,
  /** The footprint's radius (m) by kind. */
  foot: { circle: 10, menhir: 3, barrow: 8, dolmen: 4 } as Readonly<Record<AncientKind, number>>,
  salt: 7349,
  reach: { low: 0, medium: 240, high: 340, ultra: 460 } as Readonly<Record<string, number>>,
} as const;

export const ancientOn = (search: string): boolean => new URLSearchParams(search).get('ancient') !== '0';

/** One stone: its foot (x, z), height h, width w, thickness t (m), turned yaw, leaning by `lean` rad toward `leanYaw`; `fallen`: lying on its side. */
export interface Stone { x: number; z: number; h: number; w: number; t: number; yaw: number; lean: number; leanYaw: number; fallen: boolean; tint: number }

export interface Monument { kind: AncientKind; x: number; z: number; y: number; yaw: number; r: number; stones: Stone[] }

/** The order in which the kinds are tried at a site (from its hash): circles are rarest. */
function kindFor(h: number): AncientKind {
  return h < 0.22 ? 'circle' : h < 0.55 ? 'menhir' : h < 0.86 ? 'barrow' : 'dolmen';
}

/** The stones of a monument at (x, z, yaw), from its hash. */
export function stonesOf(kind: AncientKind, x: number, z: number, yaw: number, H: (k: number) => number): { r: number; stones: Stone[] } {
  const stones: Stone[] = [];
  const put = (lx: number, lz: number, s: Omit<Stone, 'x' | 'z'>) => {
    const c = Math.cos(yaw), si = Math.sin(yaw);
    stones.push({ ...s, x: x + lx * c + lz * si, z: z - lx * si + lz * c, yaw: yaw + s.yaw });
  };
  if (kind === 'circle') {
    const r = 5.5 + 3 * H(10), n = 9 + Math.floor(H(11) * 6);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (H(20 + i) - 0.5) * 0.12;
      const fallen = H(40 + i) < 0.14;
      // the entrance stone (at +z, toward the frame's front) stands taller
      const tall = i === 0 ? 1.45 : 1;
      put(Math.sin(a) * r, Math.cos(a) * r, {
        h: (1.1 + 1.0 * H(60 + i)) * tall, w: 0.85 + 0.5 * H(80 + i), t: 0.45 + 0.25 * H(100 + i),
        yaw: a + (H(120 + i) - 0.5) * 0.4, lean: fallen ? 0 : (H(140 + i) < 0.3 ? 0.08 + 0.18 * H(160 + i) : 0.02), leanYaw: H(180 + i) * Math.PI * 2,
        fallen, tint: H(200 + i),
      });
    }
    return { r, stones };
  }
  if (kind === 'menhir') {
    const pair = H(10) < 0.35;
    for (let i = 0; i < (pair ? 2 : 1); i++) {
      put(pair ? (i ? 1.6 : -1.6) : 0, 0, {
        h: 2.2 + 1.6 * H(20 + i) - (pair ? 0.4 : 0), w: 0.8 + 0.4 * H(30 + i), t: 0.45 + 0.2 * H(40 + i),
        yaw: (H(50 + i) - 0.5) * 0.5, lean: 0.03 + 0.1 * H(60 + i), leanYaw: H(70 + i) * Math.PI * 2, fallen: false, tint: H(80 + i),
      });
    }
    return { r: pair ? 2.5 : 1.2, stones };
  }
  if (kind === 'barrow') {
    const r = 4.6 + 2.2 * H(10), n = Math.round((2 * Math.PI * r) / 1.5);
    for (let i = 0; i < n; i++) {
      if (H(20 + i) < 0.18) continue; // gaps where kerb stones were taken
      const a = (i / n) * Math.PI * 2;
      put(Math.sin(a) * (r + 0.2), Math.cos(a) * (r + 0.2), {
        h: 0.55 + 0.35 * H(40 + i), w: 0.75 + 0.35 * H(60 + i), t: 0.35 + 0.15 * H(80 + i),
        yaw: a, lean: 0.05 + 0.1 * H(100 + i), leanYaw: yaw + a, fallen: false, tint: H(120 + i),
      });
    }
    return { r, stones };
  }
  // the dolmen: three uprights in a horseshoe opening to +z, the capstone resting on them, tilted a little
  const ups: [number, number, number][] = [[-0.95, -0.3, Math.PI / 2 + 0.1], [0.95, -0.25, Math.PI / 2 - 0.1], [0, -1.15, 0]];
  ups.forEach(([lx, lz, yy], i) => put(lx, lz, {
    h: 1.55 + 0.25 * H(10 + i), w: 1.1 + 0.3 * H(20 + i), t: 0.35 + 0.1 * H(30 + i),
    yaw: yy, lean: 0.03, leanYaw: H(40 + i) * 6.28, fallen: false, tint: H(50 + i),
  }));
  return { r: 2.6, stones };
}

/** The dolmen's capstone (in its frame): centre height, size, tilt. */
export const CAPSTONE = { y: 1.72, w: 3.1, d: 2.3, t: 0.55, tilt: 0.09 } as const;

/** A barrow's mound height (m) for its radius. */
export const moundH = (r: number): number => 0.4 * r;

/**
 * A1–A2: the monuments of a world. Candidates from a cell scan (one hashed point per cell), highest first; each must
 * stand on open, level-enough, good ground clear of the villages, the camp, the keep circles, `avoid` and each other.
 */
export function monuments(env: WoodEnv, seed: number, trees?: TreeIndex, avoid: readonly { x: number; z: number; r?: number }[] = []): Monument[] {
  const C = ANCIENT.cell, E = ANCIENT.extent;
  const cand: { x: number; z: number; y: number; i: number; j: number }[] = [];
  for (let i = Math.floor(-E / C); i <= Math.ceil(E / C); i++) for (let j = Math.floor(-E / C); j <= Math.ceil(E / C); j++) {
    const x = (i + 0.15 + 0.7 * hash01(seed, ANCIENT.salt, i, j)) * C, z = (j + 0.15 + 0.7 * hash01(seed, ANCIENT.salt + 1, i, j)) * C;
    const y = env.height(x, z);
    if (!Number.isFinite(y) || y > ANCIENT.maxY) continue;
    cand.push({ x, z, y, i, j });
  }
  cand.sort((a, b) => b.y - a.y || a.i - b.i || a.j - b.j);
  const out: Monument[] = [];
  const count: Record<AncientKind, number> = { circle: 0, menhir: 0, barrow: 0, dolmen: 0 };
  const slope = Math.tan((ANCIENT.maxSlope * Math.PI) / 180);
  for (const c of cand) {
    const H = (k: number) => hash01(seed, ANCIENT.salt + 2, c.i * 977 + c.j, k);
    const first = kindFor(H(0));
    const order: AncientKind[] = [first, ...(['menhir', 'barrow', 'circle', 'dolmen'] as AncientKind[]).filter((k) => k !== first)];
    const kind = order.find((k) => count[k] < ANCIENT.cap[k]);
    if (!kind) break;
    const R = ANCIENT.foot[kind];
    const { x, z } = c;
    if (env.villages.some((v) => Math.hypot(v.x - x, v.z - z) < v.r + ANCIENT.villageClear)) continue;
    if (Math.hypot(x - env.camp.x, z - env.camp.z) < ANCIENT.campClear) continue;
    if ((env.keep ?? []).some((k) => Math.hypot(k.x - x, k.z - z) < k.r + ANCIENT.keepClear + R)) continue;
    if (avoid.some((o) => Math.hypot(o.x - x, o.z - z) < (o.r ?? 8) + R)) continue;
    if (out.some((o) => Math.hypot(o.x - x, o.z - z) < ANCIENT.gap)) continue;
    if (env.density(x, z) > ANCIENT.maxDensity) continue;
    let lo = Infinity, hi = -Infinity, ok = env.ok(x, z);
    for (let k = 0; k < 12 && ok; k++) {
      const t = (k / 12) * Math.PI * 2, px = x + Math.sin(t) * R, pz = z + Math.cos(t) * R;
      if (!env.ok(px, pz)) ok = false;
      const yy = env.height(px, pz);
      lo = Math.min(lo, yy);
      hi = Math.max(hi, yy);
    }
    if (!ok || hi - lo > Math.min(ANCIENT.relief + R * 0.08, slope * 2 * R)) continue;
    if (trees && trees.near(x, z, R + ANCIENT.treeClear).length) continue;
    const yaw = H(1) * Math.PI * 2;
    const { r, stones } = stonesOf(kind, x, z, yaw, H);
    out.push({ kind, x, z, y: c.y, yaw, r, stones });
    count[kind]++;
  }
  return out;
}

/**
 * GFX-CANOPYDRIP (LIVEOPS) — «the trees drip»: the rules, pure (no three.js; canopydrip.ts and the tests use them).
 * Rain caught by leaves runs to leaf tips and falls as big drops (throughfall): under a tree it drips in rain, and
 * for a long while after it — leaves hold water longer than a roof, so trees outlast the eaves (GFX-EAVEDRIPS).
 * Drops leave from the lower part of the crown, inside its spread, at an irregular pace.
 */

export const CD = {
  /** drip points per tree crown, and how far out (fraction of the crown's half-width) they may lie */
  perTree: 16,
  spreadK: 0.8,
  /** drops leave this far up the crown (fraction of its height from the bottom) */
  fromK: 0.12,
  /** a crown: an instanced tree part at least this wide (m) and tall (m); its bottom this high over the ground (m) */
  minW: 1.4,
  minH: 1.0,
  minClear: 1.0,
  /** crown underside: vertices further out than this (fraction of the widest) are leaves; their low percentile */
  leafR: 0.4,
  leafPct: 0.08,
  /** period (s) of one drip point in hard rain and as a last slow drip; per-drop spread of the pace */
  periodFast: 0.45,
  periodSlow: 4.5,
  jitter: 0.8,
  /** reach (m) and cap */
  nearM: 32,
  maxDrops: 2400,
} as const;

export function canopydripOff(search: string): boolean {
  return /[?&]canopydrip=0\b/.test(search);
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** 0..1 how hard the crowns drip: throughfall in rain, then the leaves drain for longer than a roof (fx.wet from 0.35). */
export function canopyRate(rain: number, wet: number): number {
  return Math.max(0.85 * clamp01(rain), 0.4 * smooth(0.35, 0.9, wet));
}

/** Seconds between two drops of one point at this rate (0 → none). */
export function canopyPeriod(rate: number): number {
  if (rate < 0.02) return Infinity;
  return CD.periodFast + (CD.periodSlow - CD.periodFast) * Math.pow(1 - clamp01(rate), 2);
}

/** A stable 0..1 hash. */
export function h1(n: number): number {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/** Is this instanced part a crown (wide and tall enough), not a trunk, a fern or a grass tuft? */
export function isCrown(w: number, h: number): boolean {
  return w >= CD.minW && h >= CD.minH;
}

/**
 * Where (0..1 up its box) a tree part's crown starts: the low percentile height of the vertices that lie well out from
 * the vertical axis (leaves; the trunk stays near it). A crown-only part gives ~0, a whole tree its crown's underside.
 */
export function crownBottomK(xs: readonly number[], ys: readonly number[], zs: readonly number[]): number {
  const n = ys.length;
  if (!n) return 0;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < n; i++) {
    x0 = Math.min(x0, xs[i]!); x1 = Math.max(x1, xs[i]!); y0 = Math.min(y0, ys[i]!); y1 = Math.max(y1, ys[i]!); z0 = Math.min(z0, zs[i]!); z1 = Math.max(z1, zs[i]!);
  }
  if (y1 - y0 < 1e-6) return 0;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  let rMax = 0;
  const r = new Array<number>(n);
  for (let i = 0; i < n; i++) { r[i] = Math.hypot(xs[i]! - cx, zs[i]! - cz); rMax = Math.max(rMax, r[i]!); }
  const leaf: number[] = [];
  for (let i = 0; i < n; i++) if (r[i]! >= CD.leafR * rMax) leaf.push(ys[i]!);
  if (!leaf.length) return 0;
  leaf.sort((a, b) => a - b);
  return (leaf[Math.floor(CD.leafPct * (leaf.length - 1))]! - y0) / (y1 - y0);
}

/**
 * The drip points of one crown (world box min/max): spread over an ellipse inside its footprint, at the bottom part of
 * the crown, deterministic per tree (`key`). Each: x, y (leaving height), z, seed.
 */
export function crownDrips(minX: number, maxX: number, minY: number, maxY: number, minZ: number, maxZ: number, key: number): { x: number; y: number; z: number; seed: number }[] {
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2, rx = ((maxX - minX) / 2) * CD.spreadK, rz = ((maxZ - minZ) / 2) * CD.spreadK;
  const y = minY + (maxY - minY) * CD.fromK;
  const out = [];
  for (let i = 0; i < CD.perTree; i++) {
    const a = h1(key * 13.1 + i * 1.7) * Math.PI * 2, r = Math.sqrt(h1(key * 7.7 + i * 3.3)); // uniform over the disc
    out.push({ x: cx + Math.cos(a) * r * rx, y, z: cz + Math.sin(a) * r * rz, seed: h1(key * 3.9 + i * 5.1) });
  }
  return out;
}

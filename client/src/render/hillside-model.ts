/**
 * GFX-HILLSIDE — pure placement (no three.js) for the marks real hill grassland carries on v2 Moontrail worlds. Sheep,
 * deer and the soil's own creep step a steep grassy slope into terracettes: narrow tracks running along the contour,
 * one above the other about a metre apart. Where the turf gives way, a slip leaves an oval of bare earth below a raw
 * scarp. H1: terracette bands and slips on open grassy slopes (slope HILL.slopeMin..slopeMax degrees, wood density
 * below HILL.maxDensity — woods hold the soil — on ground a tree could stand on, clear of the camp and keep circles).
 * Deterministic per world and cell. Decorative only.
 */
import { hash01 } from './woodfloor-model.ts';
import { slopeAt, type CragEnv } from './crags-model.ts';

export const HILL = {
  /** Cell size (m): one band or one slip per cell at most. */
  cell: 22,
  /** Open grassy slopes between these slopes (degrees). */
  slopeMin: 10,
  slopeMax: 27,
  maxDensity: 0.3,
  /** Chance a qualifying cell carries a terracette band (rises with the slope). */
  bandChance: 0.7,
  /** Tracks in a band, and their spacing up the slope (m). */
  tracksMin: 3,
  tracksMax: 6,
  spacing: 1.15,
  /** Track step along the contour (m) and half-length range (m). */
  step: 1.4,
  halfMin: 5,
  halfMax: 13,
  /** Track tread width (m). */
  width: 0.34,
  /** A slip on slopes from this steepness, with this chance per cell. */
  slipMin: 13,
  slipChance: 0.4,
  campClear: 50,
  /** Faded out by distance (m), per graphics quality (thin lines alias far away). */
  reach: { low: 0, medium: 110, high: 170, ultra: 230 } as Readonly<Record<string, number>>,
} as const;

export const hillsideOn = (search: string): boolean => new URLSearchParams(search).get('hillside') !== '0';

export interface Track { pts: { x: number; z: number }[] }
export interface Band { x: number; z: number; tracks: Track[]; slope: number }
export interface Slip {
  x: number;
  z: number;
  /** downhill direction (yaw: atan2(dx, dz)) */
  yaw: number;
  /** length down the slope and width across it (m) */
  len: number;
  wide: number;
  tint: number;
}

function clear(env: CragEnv, x: number, z: number, r: number): boolean {
  if (Math.hypot(x - env.camp.x, z - env.camp.z) < HILL.campClear) return false;
  if (!env.ok(x, z)) return false;
  return !env.keep.some((k) => Math.hypot(k.x - x, k.z - z) < k.r + r);
}

/** A grassy slope where hill marks belong? */
export function hillGround(env: CragEnv, x: number, z: number): { ok: boolean; deg: number; dx: number; dz: number } {
  const s = slopeAt(env, x, z);
  const ok = s.deg >= HILL.slopeMin && s.deg <= HILL.slopeMax && env.density(x, z) < HILL.maxDensity;
  return { ok, ...s };
}

/** One terracette track: from a start point, walk along the contour both ways, holding its height. */
export function contourTrack(env: CragEnv, x0: number, z0: number, half: number, wob: number): Track {
  const y0 = env.height(x0, z0);
  const walk = (sgn: number): { x: number; z: number }[] => {
    const out: { x: number; z: number }[] = [];
    let x = x0, z = z0;
    for (let s = HILL.step; s <= half; s += HILL.step) {
      const g = slopeAt(env, x, z);
      // along the contour: perpendicular to the fall line
      let tx = -g.dz * sgn, tz = g.dx * sgn;
      // a slight wander up and down
      const w = Math.sin(s * 0.45 + wob) * 0.12;
      tx += g.dx * w; tz += g.dz * w;
      const l = Math.hypot(tx, tz) || 1;
      x += (tx / l) * HILL.step; z += (tz / l) * HILL.step;
      // hold the height: step down/up the fall line by the height error over the gradient
      const err = env.height(x, z) - y0;
      const tan = Math.tan((Math.max(4, g.deg) * Math.PI) / 180);
      const k = Math.max(-0.8, Math.min(0.8, err / tan));
      x += g.dx * k; z += g.dz * k;
      if (!hillGround(env, x, z).ok || !clear(env, x, z, 1)) break;
      out.push({ x, z });
    }
    return out;
  };
  const left = walk(-1).reverse(), right = walk(1);
  return { pts: [...left, { x: x0, z: z0 }, ...right] };
}

/** The terracette band and the slip of cell (cx, cz), if any. */
export function cellHill(env: CragEnv, seed: number, cx: number, cz: number): { band: Band | null; slip: Slip | null } {
  const h = (i: number) => hash01(seed ^ 0x4111, cx, cz, i);
  const x = (cx + 0.2 + 0.6 * h(1)) * HILL.cell, z = (cz + 0.2 + 0.6 * h(2)) * HILL.cell;
  const g = hillGround(env, x, z);
  if (!g.ok || !clear(env, x, z, 4)) return { band: null, slip: null };
  const steep = (g.deg - HILL.slopeMin) / (HILL.slopeMax - HILL.slopeMin);
  let band: Band | null = null;
  if (h(3) < HILL.bandChance * (0.45 + 0.55 * steep)) {
    const n = HILL.tracksMin + Math.floor(h(4) * (HILL.tracksMax - HILL.tracksMin + 1) * (0.6 + 0.4 * steep));
    const tracks: Track[] = [];
    for (let k = 0; k < n; k++) {
      // one above the other, up the fall line (−dx, −dz is uphill)
      const off = (k - (n - 1) / 2) * HILL.spacing * (0.9 + 0.2 * h(10 + k));
      const sx = x - g.dx * off + g.dz * (h(20 + k) - 0.5) * 2, sz = z - g.dz * off - g.dx * (h(20 + k) - 0.5) * 2;
      if (!hillGround(env, sx, sz).ok) continue;
      // the middle tracks run longest, the outer ones die out
      const half = (HILL.halfMin + (HILL.halfMax - HILL.halfMin) * h(30 + k)) * (1 - 0.35 * Math.abs(off) / (HILL.spacing * n * 0.5 + 1e-6));
      const t = contourTrack(env, sx, sz, half, h(40 + k) * 6);
      if (t.pts.length >= 4) tracks.push(t);
    }
    if (tracks.length >= 2) band = { x, z, tracks, slope: g.deg };
  }
  let slip: Slip | null = null;
  if (!band && g.deg >= HILL.slipMin && h(5) < HILL.slipChance * (0.5 + steep)) {
    slip = { x, z, yaw: Math.atan2(g.dx, g.dz), len: 3 + 3.5 * h(6), wide: 2 + 2 * h(7), tint: h(8) };
  }
  return { band, slip };
}

/** All cells of the world's play area (computed once per world; most are flat and return at once). */
export function hillMarks(env: CragEnv, seed: number, half = 980): { bands: Band[]; slips: Slip[] } {
  const bands: Band[] = [], slips: Slip[] = [];
  const n = Math.ceil(half / HILL.cell);
  for (let cx = -n; cx < n; cx++) for (let cz = -n; cz < n; cz++) {
    const { band, slip } = cellHill(env, seed, cx, cz);
    if (band) bands.push(band);
    if (slip) slips.push(slip);
  }
  return { bands, slips };
}

// ---- H2: dry gullies ----

export const GULLY = {
  /** One candidate per cell (m). */
  cell: 56,
  chance: 0.8,
  /** It starts on slopes at least this steep (degrees) and in open ground (density below). */
  startMin: 17,
  maxDensity: 0.45,
  /** Step down the fall line (m), the length range (m), and where it peters out (degrees). */
  step: 1.5,
  minLen: 12,
  maxLen: 48,
  endBelow: 7,
  /** Width at its head and at its foot (m). */
  w0: 0.5,
  w1: 1.5,
  /** Loose stones per metre of gully. */
  stonesPerM: 0.8,
} as const;

export interface Gully {
  pts: { x: number; z: number; w: number }[];
  /** the gravel fan at its foot */
  fan: { x: number; z: number; yaw: number; len: number; wide: number };
  stones: { x: number; z: number; s: number; yaw: number }[];
}

/** The gully of cell (cx, cz), if any: from a steep open start, down the fall line (meandering a little) until the slope eases. */
export function cellGully(env: CragEnv, seed: number, cx: number, cz: number): Gully | null {
  const h = (i: number) => hash01(seed ^ 0x6011, cx, cz, i);
  if (h(1) > GULLY.chance) return null;
  const x0 = (cx + 0.15 + 0.7 * h(2)) * GULLY.cell, z0 = (cz + 0.15 + 0.7 * h(3)) * GULLY.cell;
  const s0 = slopeAt(env, x0, z0);
  if (s0.deg < GULLY.startMin || env.density(x0, z0) >= GULLY.maxDensity || !clear(env, x0, z0, 3)) return null;
  const pts: { x: number; z: number; w: number }[] = [];
  let x = x0, z = z0, len = 0;
  const limit = GULLY.minLen + (GULLY.maxLen - GULLY.minLen) * h(4);
  while (len < limit) {
    const g = slopeAt(env, x, z);
    if (g.deg < GULLY.endBelow || !env.ok(x, z) || !clear(env, x, z, 1.5)) break;
    pts.push({ x, z, w: 0 });
    const wob = Math.sin(len * 0.18 + h(5) * 6) * 0.35;
    const dx = g.dx + g.dz * wob, dz = g.dz - g.dx * wob, l = Math.hypot(dx, dz) || 1;
    x += (dx / l) * GULLY.step; z += (dz / l) * GULLY.step;
    len += GULLY.step;
  }
  if (len < GULLY.minLen || pts.length < 8) return null;
  pts.forEach((p, i) => { p.w = GULLY.w0 + (GULLY.w1 - GULLY.w0) * (i / (pts.length - 1)); });
  const a = pts[pts.length - 2]!, b = pts[pts.length - 1]!;
  const yaw = Math.atan2(b.x - a.x, b.z - a.z);
  const fan = { x: b.x + Math.sin(yaw) * 1.5, z: b.z + Math.cos(yaw) * 1.5, yaw, len: 3 + 2.5 * h(6), wide: 2.5 + 2 * h(7) };
  const stones: Gully['stones'] = [];
  const n = Math.round(len * GULLY.stonesPerM);
  for (let k = 0; k < n; k++) {
    const i = Math.floor(h(20 + k * 3) * pts.length);
    const p = pts[i]!, q = pts[Math.min(pts.length - 1, i + 1)]!;
    const tx = q.x - p.x, tz = q.z - p.z, tl = Math.hypot(tx, tz) || 1;
    const off = (h(21 + k * 3) - 0.5) * p.w * 0.9;
    stones.push({ x: p.x + (-tz / tl) * off, z: p.z + (tx / tl) * off, s: 0.2 + 0.3 * h(22 + k * 3) * (0.5 + i / pts.length), yaw: h(23 + k * 3) * Math.PI * 2 });
  }
  return { pts, fan, stones };
}

export function gullies(env: CragEnv, seed: number, half = 980): Gully[] {
  const out: Gully[] = [];
  const n = Math.ceil(half / GULLY.cell);
  for (let cx = -n; cx < n; cx++) for (let cz = -n; cz < n; cz++) {
    const g = cellGully(env, seed, cx, cz);
    if (g) out.push(g);
  }
  return out;
}

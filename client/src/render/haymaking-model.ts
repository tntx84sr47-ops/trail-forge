/**
 * GFX-HAYMAKING — pure placement (no three.js) for the hay meadows of the v2 Moontrail villages. Every village kept
 * level open grass a short walk out for hay, the winter feed of its animals: in high summer it is mown with scythes
 * swath by swath, the cut grass is raked into long windrows to dry and then piled into haycocks, and the dry hay is
 * carried to a big rick by the village and thatched against the rain. H1: the meadows (HAY.perVillage per village,
 * HAY.dMin..dMax out from the village's edge, on level, open, good ground clear of the crop fields, the camp, the
 * keep circles, the other sites and each other), part of each mown — pale stubble in swaths — with the cut hay in
 * windrows on the newest swaths and in rows of haycocks on the older ones. H2: one hayrick per village by the corner
 * of its nearest meadow. Deterministic per world (seed, village id); decorative only: no collision, nothing saved.
 *
 * Frame of a meadow (partAt from woodcraft-model): the origin is its middle, the swaths run along z (its length),
 * x across them (its width); the mowing started at −x.
 */
import type { TreeIndex } from './windthrow-model.ts';
import { hash01 } from './woodfloor-model.ts';
import { partAt, type WoodEnv } from './woodcraft-model.ts';
import { insideField, type Field } from './fields-model.ts';

export const HAY = {
  perVillage: 2,
  /** Distance of the middle from the village's edge (m). */
  dMin: 45,
  dMax: 240,
  /** Length (along z) and width (across, x) ranges (m). */
  len: [26, 40] as readonly [number, number],
  wid: [15, 21] as readonly [number, number],
  /** One scythe swath (m). */
  swath: 1.6,
  /** Share of the meadow mown, and of the mown swaths already cocked (the oldest). */
  mown: [0.4, 1] as readonly [number, number],
  cocked: 0.45,
  /** A haycock about every this many metres along its row. */
  cockStep: 4.2,
  /** Level ground with no standing tree on it (the wood density is a potential, not the trees: kept below a forest's heart), at most this density, slope at most this (deg), relief over the meadow (m). */
  maxDensity: 0.7,
  maxSlope: 6,
  relief: 2.6,
  /** Kept this far from the crop fields (m) and this far apart, edge to edge-ish (m). */
  fieldMargin: 4,
  gap: 12,
  campClear: 70,
  tries: 220,
  salt: 6113,
  /** The rick (m): beyond the meadow's corner nearest the village. */
  rick: { out: 5, len: 5.2, wid: 3.4 },
  reach: { low: 0, medium: 170, high: 250, ultra: 330 } as Readonly<Record<string, number>>,
} as const;

export const haymakingOn = (search: string): boolean => new URLSearchParams(search).get('haymaking') !== '0';

export interface Meadow { village: string; x: number; z: number; yaw: number; len: number; wid: number; mown: number; tint: number }

function strHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** The sample points over a meadow's rectangle (5 × 5, edges included), in its frame. */
export function meadowPoints(len: number, wid: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) out.push([-wid / 2 + (wid * i) / 4, -len / 2 + (len * j) / 4]);
  return out;
}

/**
 * H1: the hay meadows. `fields`: the crop fields to keep clear of (GFX-FIELDS' layout); `trees`: the standing trees
 * (none in a meadow); `avoid`: circles to keep clear of (the other sites).
 */
export function meadows(env: WoodEnv, seed: number, fields: readonly Field[] = [], trees?: TreeIndex, avoid: readonly { x: number; z: number; r?: number }[] = []): Meadow[] {
  const out: Meadow[] = [];
  const slope = Math.tan((HAY.maxSlope * Math.PI) / 180);
  for (const v of env.villages) {
    const vh = strHash(v.id) ^ HAY.salt;
    for (let n = 0, got = 0; n < HAY.tries && got < HAY.perVillage; n++) {
      const H = (k: number) => hash01(seed, vh, n, k);
      const a = H(0) * Math.PI * 2, d = v.r + HAY.dMin + (HAY.dMax - HAY.dMin) * H(1);
      const x = v.x + Math.sin(a) * d, z = v.z + Math.cos(a) * d;
      const len = HAY.len[0] + (HAY.len[1] - HAY.len[0]) * H(2), wid = HAY.wid[0] + (HAY.wid[1] - HAY.wid[0]) * H(3);
      const yaw = H(4) * Math.PI;
      const R = Math.hypot(len, wid) / 2;
      if (Math.hypot(x - env.camp.x, z - env.camp.z) < HAY.campClear + R) continue;
      if ((env.keep ?? []).some((k) => Math.hypot(k.x - x, k.z - z) < k.r + R)) continue;
      if (env.villages.some((w) => Math.hypot(w.x - x, w.z - z) < w.r + R + 8)) continue;
      if (avoid.some((o) => Math.hypot(o.x - x, o.z - z) < (o.r ?? 8) + R)) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.z - z) < R + Math.hypot(o.len, o.wid) / 2 + HAY.gap)) continue;
      const m = { x, z, yaw };
      let lo = Infinity, hi = -Infinity, ok = true;
      for (const [lx, lz] of meadowPoints(len, wid)) {
        const p = partAt(m, lx, lz);
        if (!env.ok(p.x, p.z) || env.density(p.x, p.z) > HAY.maxDensity) { ok = false; break; }
        if (fields.some((f) => insideField(f, p.x, p.z, HAY.fieldMargin))) { ok = false; break; }
        const y = env.height(p.x, p.z);
        lo = Math.min(lo, y);
        hi = Math.max(hi, y);
      }
      if (!ok || hi - lo > Math.min(HAY.relief, slope * Math.hypot(len, wid))) continue;
      if (fields.some((f) => insideField(f, x, z, R))) {
        // a field's corner could still poke in between the samples: check the field's corners against the meadow
        if (fields.some((f) => fieldCorners(f).some((c) => inMeadow({ x, z, yaw, len, wid }, c.x, c.z, HAY.fieldMargin)))) continue;
      }
      if (trees && trees.near(x, z, R + 1).some((t) => inMeadow({ x, z, yaw, len, wid }, t.x, t.z, 1))) continue;
      out.push({ village: v.id, x, z, yaw, len, wid, mown: HAY.mown[0] + (HAY.mown[1] - HAY.mown[0]) * H(5), tint: H(6) });
      got++;
    }
  }
  return out;
}

function fieldCorners(f: Field): { x: number; z: number }[] {
  const ax = Math.sin(f.yaw), az = Math.cos(f.yaw);
  const out: { x: number; z: number }[] = [];
  for (const su of [-1, 1]) for (const sv of [-1, 1]) {
    const u = (su * f.len) / 2, v = (sv * f.wid) / 2;
    out.push({ x: f.x + u * ax + v * az, z: f.z + u * az - v * ax });
  }
  return out;
}

/** Is (x, z) inside the meadow's rectangle (grown by `margin`)? */
export function inMeadow(m: { x: number; z: number; yaw: number; len: number; wid: number }, x: number, z: number, margin = 0): boolean {
  const dx = x - m.x, dz = z - m.z;
  const lx = dx * Math.cos(m.yaw) - dz * Math.sin(m.yaw), lz = dx * Math.sin(m.yaw) + dz * Math.cos(m.yaw);
  return Math.abs(lx) <= m.wid / 2 + margin && Math.abs(lz) <= m.len / 2 + margin;
}

/** How many swaths across a meadow, and how many of them are mown (from −x). */
export function swaths(m: Meadow): { n: number; mown: number } {
  const n = Math.max(2, Math.floor(m.wid / HAY.swath));
  return { n, mown: Math.max(2, Math.min(n, Math.round(n * m.mown))) };
}

/**
 * The cut hay on a meadow's mown swaths, in its frame: two swaths raked into one row between them. The older rows
 * (from −x) are piled into haycocks, the newer ones still lie as windrows.
 */
export function hayRows(m: Meadow): { windrows: { x: number; z0: number; z1: number }[]; cocks: { x: number; z: number; s: number }[] } {
  const { mown } = swaths(m);
  const rows = Math.floor(mown / 2);
  const windrows: { x: number; z0: number; z1: number }[] = [];
  const cocks: { x: number; z: number; s: number }[] = [];
  const cocked = Math.floor(rows * HAY.cocked);
  for (let r = 0; r < rows; r++) {
    const x = -m.wid / 2 + HAY.swath * (2 * r + 1);
    const z0 = -m.len / 2 + 1.2, z1 = m.len / 2 - 1.2;
    if (r < cocked) {
      for (let z = z0 + 1, k = 0; z <= z1 - 0.8; z += HAY.cockStep, k++) {
        const j = hash01(Math.round(m.x * 10), Math.round(m.z * 10), r * 64 + k, 11);
        cocks.push({ x: x + (j - 0.5) * 0.5, z: z + (j - 0.5) * 0.8, s: 0.85 + 0.3 * j });
      }
    } else windrows.push({ x, z0, z1 });
  }
  return { windrows, cocks };
}

export interface Rick { village: string; x: number; z: number; yaw: number }

/** H2: one hayrick per village, just beyond the corner of its nearest meadow that is nearest the village. */
export function ricks(env: WoodEnv, list: readonly Meadow[]): Rick[] {
  const out: Rick[] = [];
  for (const v of env.villages) {
    const mine = list.filter((m) => m.village === v.id).sort((a, b) => Math.hypot(a.x - v.x, a.z - v.z) - Math.hypot(b.x - v.x, b.z - v.z));
    const m = mine[0];
    if (!m) continue;
    let best: { x: number; z: number } | null = null, bd = Infinity;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const p = partAt(m, sx * (m.wid / 2 + HAY.rick.out), sz * (m.len / 2 - HAY.rick.len));
      const d = Math.hypot(p.x - v.x, p.z - v.z);
      if (env.ok(p.x, p.z) && d < bd) { bd = d; best = p; }
    }
    if (best) out.push({ village: v.id, x: best.x, z: best.z, yaw: m.yaw });
  }
  return out;
}

// ==== H3: hay racks and the tools ====
export const RACK = {
  /** A rack's length (m) along the meadow's swaths, and how far outside its unmown long side (m). */
  len: 8,
  out: 2.6,
  /** Racks per meadow (1 or 2, by the meadow's length). */
  longMeadow: 32,
} as const;

export interface HayRack { x: number; z: number; yaw: number }

/** H3: the drying racks of a meadow (its frame's yaw: the rack runs along the swaths), outside its unmown long side, on good ground. */
export function hayRacks(env: WoodEnv, m: Meadow): HayRack[] {
  const n = m.len >= RACK.longMeadow ? 2 : 1;
  const out: HayRack[] = [];
  for (let i = 0; i < n; i++) {
    const lz = n === 1 ? 0 : (i ? 1 : -1) * (m.len / 4);
    const c = partAt(m, m.wid / 2 + RACK.out, lz), a = partAt(m, m.wid / 2 + RACK.out, lz - RACK.len / 2), b = partAt(m, m.wid / 2 + RACK.out, lz + RACK.len / 2);
    if (!env.ok(c.x, c.z) || !env.ok(a.x, a.z) || !env.ok(b.x, b.z)) continue;
    if (Math.abs(env.height(a.x, a.z) - env.height(b.x, b.z)) > 1.2) continue;
    out.push({ x: c.x, z: c.z, yaw: m.yaw });
  }
  return out;
}

/** H3: where the mowers stopped: the scythe and the rake left on the mown edge (in the meadow's frame → world). */
export function mowersRest(m: Meadow): { x: number; z: number; yaw: number } {
  const { mown } = swaths(m);
  const lx = -m.wid / 2 + mown * HAY.swath - 0.4;
  const lz = (hash01(Math.round(m.x * 10), Math.round(m.z * 10), 3, 13) - 0.5) * m.len * 0.6;
  const p = partAt(m, lx, lz);
  return { x: p.x, z: p.z, yaw: m.yaw };
}

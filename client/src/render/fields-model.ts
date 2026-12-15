/**
 * GFX-FIELDS — pure placement rules (no three.js): the crop fields round the Meadow village. render/fields.ts drapes and
 * draws them.
 *
 * The Meadow card promises «wind, wide sky, fields, horses, a mill and village life»; the windmill stands (GFX-WINDMILL)
 * but the land round the village was plain grass. A patchwork of long strip fields (late summer: ripe wheat, paler barley,
 * green oats, a fresh-ploughed strip, stubble) lies in a ring outside the village and its stables / paddocks, laid out
 * along the line from the village to the mill (old field systems follow the main track), on gentle dry ground off roads
 * and away from every place of interest. Decorative only, like region props: nothing saved, walk-through (crops are soft).
 */

export type Crop = 'wheat' | 'barley' | 'oats' | 'plough' | 'stubble';
export const CROPS: readonly Crop[] = ['wheat', 'barley', 'oats', 'plough', 'stubble'];
/** Crop height (m) above the ground. */
export const CROP_H: Record<Crop, number> = { wheat: 0.95, barley: 0.75, oats: 0.6, plough: 0.04, stubble: 0.12 };
/** Linear base colours (before lighting). */
export const CROP_COL: Record<Crop, [number, number, number]> = {
  wheat: [0.4, 0.27, 0.07], barley: [0.4, 0.34, 0.11], oats: [0.17, 0.27, 0.06], plough: [0.1, 0.066, 0.042], stubble: [0.3, 0.23, 0.1],
};

export const VILLAGE_ID = 'meadow';
export const REGION = 'meadow';
export const MAP_ID = 'moontrail';
/** Fields from the village centre: beyond its radius + RING_IN (stables and paddocks), within radius + RING_OUT. */
export const RING_IN = 42;
export const RING_OUT = 190;
/** Grid of field slots in the village→mill frame (m): field length along the axis, width across, gap between. */
export const SLOT_L = 40;
export const SLOT_W = 22;
export const GAP = 4;
export const MAX_FIELDS = 18;
export const MAX_RELIEF = 3;
export const POI_CLEAR = 10;
export const MILL_CLEAR = 16;
export const OTHER_VILLAGE_CLEAR = 25;
export const SAMPLE = 5;

export const fieldsOn = (search: string): boolean => new URLSearchParams(search).get('fields') !== '0';

export interface FieldEnv {
  heightAt(x: number, z: number): number;
  roadAt(x: number, z: number): unknown;
  regionAt(x: number, z: number): { id: string };
  water(x: number, z: number): boolean;
  villages: readonly { id: string; x: number; z: number; radius: number }[];
  poi: readonly { id: string; x: number; z: number; radius?: number }[];
}
/** A rectangle centred at (x, z), long side `len` along (sin yaw, cos yaw), `wid` across. */
export interface Field { x: number; z: number; yaw: number; len: number; wid: number; crop: Crop }

export function hash01(a: number, b: number, c = 0): number {
  let h = (Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2246822519)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Crop for a hash: wheat 40 %, barley 22 %, oats 16 %, plough 11 %, stubble 11 %. */
export function cropOf(h: number): Crop {
  return h < 0.4 ? 'wheat' : h < 0.62 ? 'barley' : h < 0.78 ? 'oats' : h < 0.89 ? 'plough' : 'stubble';
}

/** World point of field-local (u along, v across). */
export function fieldPoint(f: Field, u: number, v: number): { x: number; z: number } {
  const ax = Math.sin(f.yaw), az = Math.cos(f.yaw);
  return { x: f.x + ax * u + az * v, z: f.z + az * u - ax * v };
}

/** Is (x, z) inside the field (plus a margin)? */
export function insideField(f: Field, x: number, z: number, margin = 0): boolean {
  const dx = x - f.x, dz = z - f.z;
  const ax = Math.sin(f.yaw), az = Math.cos(f.yaw);
  const u = dx * ax + dz * az, v = dx * az - dz * ax;
  return Math.abs(u) <= f.len / 2 + margin && Math.abs(v) <= f.wid / 2 + margin;
}

/** The fields of a world (deterministic per seed). `mill` = the windmill site to keep clear and to align with (optional). */
export function fieldLayout(env: FieldEnv, seed: number, mill: { x: number; z: number } | null): Field[] {
  const v = env.villages.find((q) => q.id === VILLAGE_ID);
  if (!v) return [];
  const yaw = mill ? Math.atan2(mill.x - v.x, mill.z - v.z) : 0;
  const rIn = v.radius + RING_IN, rOut = v.radius + RING_OUT;
  const out: Field[] = [];
  const n = Math.ceil(rOut / SLOT_L) + 1, m = Math.ceil(rOut / SLOT_W) + 1;
  for (let i = -n; i <= n; i++) for (let j = -m; j <= m; j++) {
    const h = hash01(seed, i * 131 + j, 5);
    if (h > 0.82) continue; // some slots stay meadow: a patchwork, not a carpet
    const len = SLOT_L - GAP - 8 * hash01(seed, i, j * 7 + 1);
    const wid = SLOT_W - GAP - 6 * hash01(seed, i * 3 + 2, j);
    const proto: Field = { x: v.x, z: v.z, yaw, len, wid, crop: cropOf(hash01(seed + 3, i, j)) };
    const c = fieldPoint(proto, i * SLOT_L, j * SLOT_W);
    const f: Field = { ...proto, x: c.x, z: c.z };
    if (fits(env, f, v, mill, rIn, rOut)) out.push(f);
  }
  // nearest the village first (the fields a village works lie close round it), never more than MAX_FIELDS
  return out.sort((a, b) => Math.hypot(a.x - v.x, a.z - v.z) - Math.hypot(b.x - v.x, b.z - v.z)).slice(0, MAX_FIELDS);
}

function fits(env: FieldEnv, f: Field, v: { x: number; z: number; radius: number }, mill: { x: number; z: number } | null, rIn: number, rOut: number): boolean {
  let lo = Infinity, hi = -Infinity;
  for (let u = -f.len / 2; u <= f.len / 2 + 1e-6; u += SAMPLE) for (let w = -f.wid / 2; w <= f.wid / 2 + 1e-6; w += SAMPLE) {
    const p = fieldPoint(f, u, w);
    const d = Math.hypot(p.x - v.x, p.z - v.z);
    if (d < rIn || d > rOut) return false;
    if (env.regionAt(p.x, p.z).id !== REGION) return false;
    if (env.roadAt(p.x, p.z) || env.water(p.x, p.z)) return false;
    if (mill && Math.hypot(p.x - mill.x, p.z - mill.z) < MILL_CLEAR) return false;
    for (const q of env.poi) if (Math.hypot(q.x - p.x, q.z - p.z) < (q.radius ?? 8) + POI_CLEAR) return false;
    for (const o of env.villages) if (o !== v && Math.hypot(o.x - p.x, o.z - p.z) < o.radius + OTHER_VILLAGE_CLEAR) return false;
    const y = env.heightAt(p.x, p.z);
    lo = Math.min(lo, y); hi = Math.max(hi, y);
  }
  return hi - lo <= MAX_RELIEF;
}

// ==== GFX-FIELDS-2: harvest life ====
/** Stooks: sheaves stood up in rows on a field just reaped, to dry before carting. Spacing (m) along / across the rows. */
export const STOOK_ALONG = 4;
export const STOOK_ACROSS = 4.5;
export const STOOK_MARGIN = 3;
/** Share of stubble fields still carrying their stooks (the rest are carted); the nearest stubble field always does. */
export const STOOK_FIELDS = 0.7;
/** Share of stook places left empty (already carted / never set). */
export const STOOK_GAPS = 0.15;
export interface Stook { x: number; z: number; yaw: number; s: number; lean: number }

/** Stook spots on the stubble fields (fields as fieldLayout returns them, nearest the village first). */
export function stookSpots(fields: readonly Field[], seed: number): Stook[] {
  const out: Stook[] = [];
  let first = true;
  fields.forEach((f, fi) => {
    if (f.crop !== 'stubble') return;
    const keep = first || hash01(seed, fi, 91) < STOOK_FIELDS;
    first = false;
    if (!keep) return;
    const nu = Math.floor((f.len - 2 * STOOK_MARGIN) / STOOK_ALONG), nv = Math.floor((f.wid - 2 * STOOK_MARGIN) / STOOK_ACROSS);
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const r = hash01(seed + fi * 13, i, j * 5 + 2);
      if (r < STOOK_GAPS) continue;
      // set by hand: never quite on the grid
      const u = -f.len / 2 + STOOK_MARGIN + i * STOOK_ALONG + ((f.len - 2 * STOOK_MARGIN) - nu * STOOK_ALONG) / 2 + (hash01(fi, i, j * 3) - 0.5) * 1.2;
      const v = -f.wid / 2 + STOOK_MARGIN + j * STOOK_ACROSS + ((f.wid - 2 * STOOK_MARGIN) - nv * STOOK_ACROSS) / 2 + (hash01(fi, j, i * 3 + 1) - 0.5) * 1.0;
      const p = fieldPoint(f, u, v);
      out.push({ x: p.x, z: p.z, yaw: f.yaw + Math.PI / 2 + (r - 0.5) * 0.8, // ridge along the rows
         s: 0.88 + 0.24 * hash01(fi, i * 7, j), lean: (hash01(i, j, fi * 5) - 0.5) * 0.12 });
    }
  });
  return out;
}

/** Field weeds: share of edge stalks that are poppies or cornflowers instead of ears (shader uses the same numbers). */
export const FLOWER_SHARE = 0.07;
// ==== GFX-FIELDS-2 end ====

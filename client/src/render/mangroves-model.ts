/**
 * GFX-MANGROVES — pure placement rules (no three.js): where mangroves grow on a Florida v2 world. render/mangroves.ts
 * draws them.
 *
 * The Warm Coast card promises «mangrove channels». Red mangroves grow where fresh water meets the sea, rooted in the mud
 * of low banks: here along both banks of the river that runs from the lake to the sea (outlet 'sea') inside the Warm Coast
 * polygon, and in a thicket round its sea end. Only on low banks (the ground 0.2–2 m above the water), never on a bridge
 * approach, a road or next to the W56 swim pool, at least SPACING apart.
 */

export interface RiverPt { x: number; z: number; surface: number }
export interface MangroveEnv {
  rivers: readonly { id: string; width: number; outlet: string; pts: readonly RiverPt[] }[];
  bridges: readonly { x: number; z: number }[];
  pool: { x: number; z: number; r: number } | null;
  heightAt(x: number, z: number): number;
  roadAt(x: number, z: number): unknown;
  regionAt(x: number, z: number): { id: string };
}
export interface Mangrove { x: number; y: number; z: number; yaw: number; s: number; /** height stretch */ h: number; /** lean (rad) toward the water-ish side, and its azimuth */ lean: number; leanYaw: number; tint: number }

export const REGION = 'lighthouse';
export const MAP_ID = 'florida';
/** Share of bank slots (every river sample, each side) that get a tree. */
export const DENSITY = 0.6;
/** Second, looser row further from the water (a thicket, not an avenue). */
export const BACK_DENSITY = 0.45;
/** Bank height above the water where roots can stand (m). */
export const BANK_MIN = 0.2;
export const BANK_MAX = 2.0;
/** The back row stands on the top of the carved channel wall (2–3 m above the water there). */
export const BACK_MAX = 3.0;
export const SPACING = 4.5;
export const BRIDGE_CLEAR = 16;
export const ROAD_CLEAR = 5;
export const POOL_CLEAR = 12;
export const MAX_TREES = 180;
/** Thicket round the river's sea end: tries and radius range (m). */
export const MOUTH_TRIES = 40;
export const MOUTH_R: readonly [number, number] = [8, 34];

export const mangrovesOn = (search: string): boolean => new URLSearchParams(search).get('mangroves') !== '0';

export function hash01(a: number, b: number, c = 0): number {
  let h = (Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2246822519)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** All mangroves of a world (deterministic for a seed). */
export function mangroveSpots(env: MangroveEnv, seed: number): Mangrove[] {
  const out: Mangrove[] = [];
  const cell = new Map<string, Mangrove[]>();
  const key = (x: number, z: number) => `${Math.floor(x / SPACING)},${Math.floor(z / SPACING)}`;
  const tooClose = (x: number, z: number): boolean => {
    const cx = Math.floor(x / SPACING), cz = Math.floor(z / SPACING);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      for (const m of cell.get(`${cx + i},${cz + j}`) ?? []) if (Math.hypot(m.x - x, m.z - z) < SPACING) return true;
    }
    return false;
  };
  const clear = (x: number, z: number): boolean => {
    if (env.regionAt(x, z).id !== REGION) return false;
    for (const b of env.bridges) if (Math.hypot(b.x - x, b.z - z) < BRIDGE_CLEAR) return false;
    if (env.pool && Math.hypot(env.pool.x - x, env.pool.z - z) < env.pool.r + POOL_CLEAR) return false;
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      if (env.roadAt(x + Math.sin(a) * ROAD_CLEAR, z + Math.cos(a) * ROAD_CLEAR)) return false;
    }
    return !env.roadAt(x, z) && !tooClose(x, z);
  };
  const add = (x: number, z: number, surface: number, h1: number, h2: number, lo = BANK_MIN, hi = BANK_MAX): void => {
    if (out.length >= MAX_TREES) return;
    const g = env.heightAt(x, z);
    const above = g - surface;
    if (!(above >= lo && above <= hi) || !clear(x, z)) return;
    const h3 = hash01(seed + 9, Math.floor(x * 3), Math.floor(z * 3));
    const m: Mangrove = {
      x, y: g, z, yaw: h1 * Math.PI * 2, s: 0.65 + 0.7 * h2 * h2, h: 0.8 + 0.45 * h3, lean: 0.14 * hash01(seed + 10, Math.floor(x), Math.floor(z)),
      leanYaw: hash01(seed + 11, Math.floor(x), Math.floor(z)) * Math.PI * 2, tint: hash01(seed, Math.floor(x), Math.floor(z)),
    };
    out.push(m);
    const k = key(x, z);
    cell.set(k, [...(cell.get(k) ?? []), m]);
  };
  env.rivers.forEach((r, ri) => {
    if (r.outlet !== 'sea') return;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const p = r.pts[i]!, q = r.pts[i + 1]!;
      const dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1;
      const nx = -dz / l, nz = dx / l;
      for (const side of [-1, 1]) {
        if (hash01(seed, ri * 4096 + i, side) >= DENSITY) continue;
        const off = r.width / 2 + 0.8 + 1.8 * hash01(seed + 1, i, side);
        const along = (hash01(seed + 12, i, side) - 0.5) * 4; // break the even 6 m rhythm of the river samples
        const ux = dx / l, uz = dz / l;
        add(p.x + nx * off * side + ux * along, p.z + nz * off * side + uz * along, p.surface, hash01(seed + 2, i, side), hash01(seed + 3, i, side));
        if (hash01(seed + 13, i, side) < BACK_DENSITY) {
          const back = r.width / 2 + 4 + 3.5 * hash01(seed + 14, i, side);
          const al2 = (hash01(seed + 15, i, side) - 0.5) * 5;
          add(p.x + nx * back * side + ux * al2, p.z + nz * back * side + uz * al2, p.surface, hash01(seed + 16, i, side), hash01(seed + 17, i, side), BANK_MIN, BACK_MAX);
        }
      }
    }
    const end = r.pts[r.pts.length - 1];
    if (!end) return;
    for (let k = 0; k < MOUTH_TRIES; k++) {
      const a = hash01(seed + 4, ri, k) * Math.PI * 2;
      const rad = MOUTH_R[0] + (MOUTH_R[1] - MOUTH_R[0]) * hash01(seed + 5, ri, k);
      add(end.x + Math.sin(a) * rad, end.z + Math.cos(a) * rad, end.surface, hash01(seed + 6, ri, k), hash01(seed + 7, ri, k), -0.3);
    }
  });
  return out;
}

/** Instances to draw: the trees within `reach` of the camera (the whole set is spread over ~600 m of river). */
export function nearTrees(all: readonly Mangrove[], cx: number, cz: number, reach: number): Mangrove[] {
  return all.filter((m) => Math.hypot(m.x - cx, m.z - cz) <= reach);
}

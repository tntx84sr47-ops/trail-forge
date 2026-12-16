/**
 * WORLD W116 BROOK-VALLEY — the pure part (no three.js, root-testable). A brook keeps the ground of its valley floor wet:
 * the strip a few metres either side, not much higher than the water, is wet meadow — lusher, cooler green, with sedge
 * tussocks and meadowsweet / marsh-marigold clumps — while the slopes above stay dry grassland. This gives:
 *  - `valleyWet(brooks, heightAt, x, z)`: 0 (dry) … 1 (wet meadow) from the distance to the water and the height above it;
 *  - `bakeValley(...)`: that value on a 2 m grid (bytes) for the v1 ground shader;
 *  - `valleyPlants(...)`: the tussocks and flower clumps on the wet meadow, clear of the water, paths, camp, villages and
 *    builds. Deterministic per seed; decorative (walk-through).
 */
import { hash01 } from './geom.ts';
import { brookDist, type Brook } from './v1-brook.ts';
import { bankClear, type BankWorld } from './v1-brook-banks.ts';

export const V1_VALLEY = {
  /** Wet meadow out to this far from the water's edge (m), fading over the last fadeM. */
  reachM: 12,
  fadeM: 6,
  /** …and up to this high above the water there (m), fading over the last riseFadeM. */
  riseM: 1.2,
  riseFadeM: 0.7,
  /** Grid of the baked field (m) and margin round the brooks (m). */
  texelM: 2,
  marginM: 16,
  /** Plants: a candidate every gridM metres (jittered); a tussock / flower clump where wet ≥ minWet, with these chances × wet. */
  gridM: 2.4,
  minWet: 0.45,
  tussockChance: 0.34,
  flowerChance: 0.16,
  /** Plants keep this far off the water's edge (m). */
  waterClearM: 0.5,
} as const;

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The water surface (m) of the brook point nearest (x, z), and how far that point is (centre line). */
function nearestWater(brooks: readonly Brook[], heightAt: (x: number, z: number) => number, x: number, z: number): { y: number; d: number } {
  let best = Infinity, bx = 0, bz = 0;
  for (const b of brooks) for (let i = 0; i < b.pts.length; i += 2) {
    const p = b.pts[i]!;
    if (Math.abs(p.x - x) > 40 || Math.abs(p.z - z) > 40) continue;
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < best) { best = d; bx = p.x; bz = p.z; }
  }
  if (!isFinite(best)) return { y: Infinity, d: Infinity };
  let y = heightAt(bx, bz);
  for (const b of brooks) for (const pd of b.ponds) if (Math.hypot(pd.x - bx, pd.z - bz) < 30) y = Math.max(y, Math.min(pd.level, y + 1)); // a pond holds the water up
  return { y, d: Math.sqrt(best) };
}

/** How wet the valley floor is at (x, z): 0 dry … 1 wet meadow (in the water itself too). */
export function valleyWet(brooks: readonly Brook[], heightAt: (x: number, z: number) => number, x: number, z: number): number {
  if (!brooks.length) return 0;
  const edge = brookDist(brooks, x, z);
  if (edge > V1_VALLEY.reachM) return 0;
  const w = nearestWater(brooks, heightAt, x, z);
  if (!isFinite(w.y)) return 0;
  const rise = heightAt(x, z) - w.y;
  const byDist = 1 - smooth(V1_VALLEY.reachM - V1_VALLEY.fadeM, V1_VALLEY.reachM, Math.max(0, edge));
  const byRise = 1 - smooth(V1_VALLEY.riseM - V1_VALLEY.riseFadeM, V1_VALLEY.riseM, rise);
  return byDist * byRise;
}

export interface ValleyField { data: Uint8Array; w: number; h: number; minX: number; minZ: number; texelM: number }

const bakes = new WeakMap<readonly Brook[], ValleyField | null>();

/** The wet-meadow value on a grid round the brooks (byte 0..255), for the ground shader. Null with no brook. Cached per brook set. */
export function bakeValley(brooks: readonly Brook[], heightAt: (x: number, z: number) => number): ValleyField | null {
  if (bakes.has(brooks)) return bakes.get(brooks)!;
  const f = bakeValleyNow(brooks, heightAt);
  bakes.set(brooks, f);
  return f;
}

function bakeValleyNow(brooks: readonly Brook[], heightAt: (x: number, z: number) => number): ValleyField | null {
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const b of brooks) for (const p of b.pts) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
  }
  if (!isFinite(minX)) return null;
  const t = V1_VALLEY.texelM, m = V1_VALLEY.marginM;
  minX -= m; minZ -= m; maxX += m; maxZ += m;
  const w = Math.ceil((maxX - minX) / t) + 1, h = Math.ceil((maxZ - minZ) / t) + 1;
  const data = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) data[j * w + i] = Math.round(valleyWet(brooks, heightAt, minX + i * t, minZ + j * t) * 255);
  return { data, w, h, minX, minZ, texelM: t };
}

/** The field's value at (x, z) (bilinear, as the GPU samples it), 0..1; 0 outside. */
export function sampleValley(f: ValleyField, x: number, z: number): number {
  const fx = (x - f.minX) / f.texelM, fz = (z - f.minZ) / f.texelM;
  if (fx < 0 || fz < 0 || fx > f.w - 1 || fz > f.h - 1) return 0;
  const i = Math.min(f.w - 2, Math.floor(fx)), j = Math.min(f.h - 2, Math.floor(fz)), u = fx - i, v = fz - j;
  const g = (a: number, b: number): number => f.data[b * f.w + a]!;
  return ((g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v) / 255;
}

export type ValleyKind = 'tussock' | 'flower';
export interface ValleyPlant { kind: ValleyKind; x: number; z: number; s: number; yaw: number; wet: number; /** flowers: 0 meadowsweet (cream), 1 marsh marigold (yellow) */ hue: number }

const cache = new WeakMap<readonly Brook[], ValleyPlant[]>();

/** The tussocks and flower clumps of the wet meadow (cached per brook set). */
export function valleyPlants(brooks: readonly Brook[], seed: number, w: BankWorld, heightAt: (x: number, z: number) => number, waterLevel: number, field?: ValleyField | null): ValleyPlant[] {
  const hit = cache.get(brooks);
  if (hit) return hit;
  const out: ValleyPlant[] = [];
  const f = field === undefined ? bakeValley(brooks, heightAt) : field;
  if (f) {
    const g = V1_VALLEY.gridM;
    const x0 = f.minX, z0 = f.minZ, x1 = f.minX + (f.w - 1) * f.texelM, z1 = f.minZ + (f.h - 1) * f.texelM;
    let q = 0;
    for (let z = z0; z <= z1; z += g) for (let x = x0; x <= x1; x += g, q++) {
      const px = x + (hash01(seed + 1601, q) - 0.5) * g, pz = z + (hash01(q + 9, seed + 1607) - 0.5) * g;
      const wet = sampleValley(f, px, pz);
      if (wet < V1_VALLEY.minWet) continue;
      const r = hash01(seed + 1613 + (q % 7), q * 3 + 1);
      let kind: ValleyKind | null = null;
      if (r < V1_VALLEY.tussockChance * wet) kind = 'tussock';
      else if (r < (V1_VALLEY.tussockChance + V1_VALLEY.flowerChance) * wet) kind = 'flower';
      if (!kind) continue;
      if (brookDist(brooks, px, pz) < V1_VALLEY.waterClearM) continue;
      if (!bankClear(w, brooks, px, pz, heightAt, waterLevel)) continue;
      const r2 = hash01(q + 77, seed + 1619);
      out.push({ kind, x: px, z: pz, s: 0.75 + 0.55 * r2, yaw: hash01(q, seed + 1621) * 6.283, wet, hue: kind === 'flower' ? (hash01(q + 3, seed + 1627) < 0.6 ? 0 : 1) : 0 });
    }
  }
  cache.set(brooks, out);
  return out;
}

/**
 * GX-WET: tent / cloth / wood / horse-coat after rain.
 * Pure (no three.js). Uses the same fx.wet soak/dry as G167 / GX-CLIMATE humidity.
 * Kind: 0 skip, 1 canvas/tent, 2 wood, 3 horse coat, 4 cloth/tack.
 *
 * Does not edit WORLD terrain.ts, trees, flowers, or character files.
 */

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

/** 0..1 surface wet used by shaders. 0 on Low / software / ?wet=0. */
export function phoneWet(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  wet: number,
  enabled = true,
): number {
  if (!enabled || soft || q === 'low') return 0;
  const tier = q === 'medium' ? 0.88 : q === 'high' ? 1 : 1.08;
  return Math.min(1, clamp01(wet) * tier);
}

/** Albedo multiply: canvas soaks darkest, coat least. */
export function wetDarken(kind: number, wet: number): number {
  const w = clamp01(wet);
  if (kind <= 0 || w <= 0) return 1;
  const k = kind === 1 ? 0.5 : kind === 2 ? 0.64 : kind === 3 ? 0.72 : 0.58;
  return 1 - (1 - k) * w;
}

/** Target roughness when soaked. */
export function wetRough(kind: number, wet: number): number {
  const w = clamp01(wet);
  if (kind <= 0 || w <= 0) return 1;
  const glossy = kind === 1 ? 0.22 : kind === 2 ? 0.3 : kind === 3 ? 0.36 : 0.26;
  return 1 - (1 - glossy) * w;
}

export function wetEnabled(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  search: string,
  enabled = true,
): boolean {
  if (!enabled || soft || q === 'low') return false;
  return !/[?&]wet=0(?:&|$)/.test(search);
}

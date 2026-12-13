/**
 * One region palette for the world map and the ground.
 *
 * The tint is what the terrain multiplies onto the grass (the numbers the
 * ground already used). The map swatch is that tint mixed with the same
 * rock / dirt / sand weights the splat uses, so a forest on the map is the
 * forest under your feet and a ridge is the greyer ground, not a separate paint.
 * No three.js, so root tests can lock it. `?mapcolour=0` is the old map paint.
 */

export interface RegionGround {
  tint: readonly [number, number, number];
  rock: number;
  dirt: number;
  sand: number;
}

/** Grass-layer multipliers and splat bias. Kept equal to the previous ground-bake table. */
export const REGION_GROUND_COLOUR: Record<string, RegionGround> = {
  lake: { tint: [0.95, 1.05, 0.9], rock: 0.02, dirt: 0.06, sand: 0.0 },
  forest: { tint: [0.74, 0.9, 0.66], rock: 0.04, dirt: 0.22, sand: 0.0 },
  meadow: { tint: [1.14, 1.06, 0.7], rock: 0.0, dirt: 0.04, sand: 0.0 },
  ridge: { tint: [0.88, 0.92, 0.84], rock: 0.55, dirt: 0.12, sand: 0.0 },
  lighthouse: { tint: [1.08, 1.04, 0.78], rock: 0.02, dirt: 0.04, sand: 0.42 },
};

/** The flat colours the map used before they were derived from the ground. */
export const LEGACY_MAP_FILL: Record<string, string> = {
  lake: '#b9d3b0',
  forest: '#8fb27f',
  meadow: '#d7d79a',
  ridge: '#bdb6a6',
  lighthouse: '#e6d6a6',
};

/** Mid grass the tint multiplies, in the same 0–1 space as the tint. */
const PAPER = [0.78, 0.8, 0.62] as const;
const DIRT = [0.55, 0.42, 0.3] as const;
const ROCK = [0.52, 0.5, 0.47] as const;
const SAND = [0.82, 0.72, 0.48] as const;

export interface Swatch {
  r: number;
  g: number;
  b: number;
}

/** The colour a region reads as: tinted grass, plus the rock, dirt and sand that region actually draws. */
export function regionSwatch(id: string): Swatch {
  const g = REGION_GROUND_COLOUR[id] ?? REGION_GROUND_COLOUR.meadow!;
  const grassW = Math.max(0.2, 1 - g.rock - g.dirt - g.sand);
  const sum = grassW + g.dirt + g.rock + g.sand;
  const ch = (i: 0 | 1 | 2) => (PAPER[i] * g.tint[i] * grassW + DIRT[i] * g.dirt + ROCK[i] * g.rock + SAND[i] * g.sand) / sum;
  return { r: ch(0), g: ch(1), b: ch(2) };
}

function hexByte(n: number): string {
  return Math.round(Math.min(1, Math.max(0, n)) * 255).toString(16).padStart(2, '0');
}

/** Flat map fill for a region, derived from the ground palette. */
export function regionFill(id: string): string {
  const s = regionSwatch(id);
  return '#' + hexByte(s.r) + hexByte(s.g) + hexByte(s.b);
}

/** `?mapcolour=0` paints the map the old way. The ground tint does not have an off switch: it is the source. */
export function mapRegionFill(id: string, search: string): string {
  if (/[?&]mapcolour=0(?:&|$)/.test(search)) return LEGACY_MAP_FILL[id] ?? '#d8cfa8';
  return regionFill(id);
}

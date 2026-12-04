/**
 * T-36 A2 — bakes the v2 roads and rivers into one RGBA texture for the terrain shader (pure, no three.js: unit-tested).
 *   R = signed distance to the nearest road edge   (128 = edge, 12 steps per metre, < 128 inside the road)
 *   G = surface id of that road * SURFACE_STEP   (see SURFACES)
 *   B = signed distance to the nearest river edge (same encoding)
 *   A = 255
 * A distance field survives bilinear filtering, so 2.1 m texels still give crisp 3-4 m wide roads.
 */
import type { World2Model, Surface } from '@shared/world/index.ts';

export const SURFACES: readonly Surface[] = [
  'packed_earth',
  'gravel',
  'stone',
  'stone_steps',
  'roots',
  'grass',
  'bridge',
  'bridge_or_ferry',
  'boardwalk',
  'karst',
  'sand',
];
export const SURFACE_STEP = 20;
export const SDF_PER_M = 12;
export const GROUND_HALF = 1100;

export interface GroundBake {
  size: number;
  half: number;
  data: Uint8Array;
}

const enc = (e: number): number => Math.max(0, Math.min(255, Math.round(128 + e * SDF_PER_M)));

/** Decode helpers mirrored by the shader; used by tests. */
export function sampleBake(b: GroundBake, x: number, z: number): { roadEdge: number; surface: Surface; riverEdge: number } {
  const i = Math.max(0, Math.min(b.size - 1, Math.floor(((x + b.half) / (2 * b.half)) * b.size)));
  const j = Math.max(0, Math.min(b.size - 1, Math.floor(((z + b.half) / (2 * b.half)) * b.size)));
  const o = (j * b.size + i) * 4;
  return {
    roadEdge: (b.data[o]! - 128) / SDF_PER_M,
    surface: SURFACES[Math.round(b.data[o + 1]! / SURFACE_STEP)] ?? 'packed_earth',
    riverEdge: (b.data[o + 2]! - 128) / SDF_PER_M,
  };
}

export function bakeGround(w: World2Model, size = 1024, half = GROUND_HALF): GroundBake {
  const data = new Uint8Array(size * size * 4);
  for (let k = 0; k < size * size; k++) {
    data[k * 4] = 255;
    data[k * 4 + 2] = 255;
    data[k * 4 + 3] = 255;
  }
  const texel = (2 * half) / size;
  const reach = 127 / SDF_PER_M;
  const stamp = (ax: number, az: number, bx: number, bz: number, hw: number, ch: 0 | 2, id: number) => {
    const pad = hw + reach;
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - pad + half) / texel));
    const i1 = Math.min(size - 1, Math.ceil((Math.max(ax, bx) + pad + half) / texel));
    const j0 = Math.max(0, Math.floor((Math.min(az, bz) - pad + half) / texel));
    const j1 = Math.min(size - 1, Math.ceil((Math.max(az, bz) + pad + half) / texel));
    const abx = bx - ax;
    const abz = bz - az;
    const l2 = abx * abx + abz * abz || 1;
    for (let j = j0; j <= j1; j++) {
      const z = -half + (j + 0.5) * texel;
      for (let i = i0; i <= i1; i++) {
        const x = -half + (i + 0.5) * texel;
        const t = Math.max(0, Math.min(1, ((x - ax) * abx + (z - az) * abz) / l2));
        const d = Math.hypot(x - ax - abx * t, z - az - abz * t);
        const v = enc(d - hw);
        const o = (j * size + i) * 4;
        if (v < data[o + ch]!) {
          data[o + ch] = v;
          if (ch === 0) data[o + 1] = id * SURFACE_STEP;
        }
      }
    }
  };
  for (const r of w.roads) {
    const id = Math.max(0, SURFACES.indexOf(r.surface));
    for (let k = 1; k < r.pts.length; k++) stamp(r.pts[k - 1]!.x, r.pts[k - 1]!.z, r.pts[k]!.x, r.pts[k]!.z, r.halfWidth, 0, id);
  }
  for (const r of w.rivers) {
    for (let k = 1; k < r.pts.length; k++) stamp(r.pts[k - 1]!.x, r.pts[k - 1]!.z, r.pts[k]!.x, r.pts[k]!.z, r.width / 2, 2, 0);
  }
  return { size, half, data };
}

/** Region palette for the ground (multiplies the grass layer) and default splat bias per region. */
export const REGION_GROUND: Record<string, { tint: [number, number, number]; rock: number; dirt: number; sand: number }> = {
  lake: { tint: [0.95, 1.05, 0.9], rock: 0.02, dirt: 0.06, sand: 0.0 },
  forest: { tint: [0.74, 0.9, 0.66], rock: 0.04, dirt: 0.22, sand: 0.0 },
  meadow: { tint: [1.14, 1.06, 0.7], rock: 0.0, dirt: 0.04, sand: 0.0 },
  ridge: { tint: [0.88, 0.92, 0.84], rock: 0.55, dirt: 0.12, sand: 0.0 },
  lighthouse: { tint: [1.08, 1.04, 0.78], rock: 0.02, dirt: 0.04, sand: 0.42 },
};

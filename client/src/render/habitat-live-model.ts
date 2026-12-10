/* LEAD ART-INT-5: pure rules for the live habitat layer (ChatGPT's gfx/habitat-art-data.mjs drawn on the real ground). No three here, so root tests can import it. */
import type { HabitatQuality, HabitatRegion, HabitatSample } from './gfx/habitat-art-data.mjs';

export type Tier = 'low' | 'medium' | 'high' | 'ultra';
/** Low tier and battery saver draw nothing (the plan: Lite keeps the plain terrain). */
export const habitatQuality = (tier: Tier, saver: boolean): HabitatQuality | null => (saver || tier === 'low' ? null : tier);
export const habitatRegion = (id: string): HabitatRegion => (id === 'lake' || id === 'forest' || id === 'ridge' || id === 'lighthouse' ? id : 'meadow');

/** Rebuild when the hero moved this far from the last centre (the patch radius is 22 m, so the edge never shows a hole), or the setup changed. */
export const REBUILD_DIST = 7;
export const PATCH_RADIUS = 22;
export function needsRebuild(last: { x: number; z: number; key: string } | null, x: number, z: number, key: string): boolean {
  return !last || last.key !== key || Math.hypot(x - last.x, z - last.z) > REBUILD_DIST;
}

/** Ground slope (rise per metre) from the live height function, over a 1 m cross. */
export function slopeAt(h: (x: number, z: number) => number, x: number, z: number): number {
  const dx = (h(x + 0.5, z) - h(x - 0.5, z)) / 1;
  const dz = (h(x, z + 0.5) - h(x, z - 0.5)) / 1;
  return Math.hypot(dx, dz);
}

export interface Spot { x: number; z: number }
/** Plants keep clear of anything the family built and of village buildings (1.8 m margin). */
export function blockedBy(spots: readonly Spot[], x: number, z: number, margin = 1.8): boolean {
  for (const s of spots) if (Math.abs(s.x - x) < margin && Math.abs(s.z - z) < margin && Math.hypot(s.x - x, s.z - z) < margin) return true;
  return false;
}

export function liveSample(h: (x: number, z: number) => number, waterY: number, spots: readonly Spot[]) {
  return (x: number, z: number): HabitatSample | null => {
    const y = h(x, z);
    if (!Number.isFinite(y)) return null;
    return { y, waterY, slope: slopeAt(h, x, z), blocked: blockedBy(spots, x, z) };
  };
}

/** Where plants may not grow: placed builds and village buildings, flattened to points. */
export function keepClear(builds: readonly Spot[] | undefined, villages: readonly { buildings: readonly Spot[] }[]): Spot[] {
  const out: Spot[] = [];
  for (const b of builds ?? []) out.push({ x: b.x, z: b.z });
  for (const v of villages) for (const b of v.buildings) out.push({ x: b.x, z: b.z });
  return out;
}

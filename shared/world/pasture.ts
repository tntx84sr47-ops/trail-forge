/**
 * W5a — the paddock round a stable's pasture (where H6b retired horses graze, shared/world/horse-retire.ts). A ring of
 * posts with two rails, a gate gap facing the stable. Pure from the stable record and the terrain (the same for every
 * client, nothing saved). The pasture side is chosen clear of roads and water (pastureOf with the terrain); a post
 * that would still stand in water or on a road is left out, and the rail there is open. Numbers are proposals.
 */
import type { HeightContext } from '../terrain.ts';
import { RETIRE, pastureOf } from './horse-retire.ts';
import type { StableRec } from './stables.ts';
import { waterAt } from './water.ts';

export const PASTURE = {
  /** Fence radius round the pasture centre (retired horses graze within RETIRE.roamM). */
  r: RETIRE.fenceM,
  /** About this far between posts. */
  postGap: 2.4,
  /** Rail heights over the ground. */
  rails: [0.55, 1.05],
  /** Post height. */
  postH: 1.3,
} as const;

export interface FencePost {
  x: number;
  z: number;
  /** Ground under the post. */
  y: number;
  /** A rail runs from this post to the next one (false at the gate and next to a skipped post). */
  rail: boolean;
}

export interface PastureFence {
  stable: string;
  cx: number;
  cz: number;
  posts: FencePost[];
  /** The gate gap (its middle) and the way it faces (toward the stable). */
  gate: { x: number; z: number; yaw: number };
}

/** The paddock of stable `s`. */
export function pastureFence(s: StableRec, c: HeightContext): PastureFence {
  const ctr = pastureOf(s, c);
  const ga = Math.atan2(s.x - ctr.x, s.z - ctr.z); // toward the stable
  const n = Math.max(8, Math.round((2 * Math.PI * PASTURE.r) / PASTURE.postGap));
  const step = (2 * Math.PI) / n;
  const raw = Array.from({ length: n }, (_, k) => {
    const a = ga + (k + 0.5) * step; // the gap between the last and the first post is the gate
    const x = ctr.x + Math.sin(a) * PASTURE.r;
    const z = ctr.z + Math.cos(a) * PASTURE.r;
    const wet = waterAt(c, x, z, 1.3).kind !== 'dry';
    const road = (c.world2?.roadAt(x, z)?.w ?? 0) > 0.3;
    return { x, z, y: c.heightAt(x, z), ok: !wet && !road };
  });
  const posts: FencePost[] = [];
  raw.forEach((p, k) => {
    if (!p.ok) return;
    const next = raw[k + 1];
    posts.push({ x: p.x, z: p.z, y: p.y, rail: !!next?.ok });
  });
  return {
    stable: s.id,
    cx: ctr.x,
    cz: ctr.z,
    posts,
    gate: { x: ctr.x + Math.sin(ga) * PASTURE.r, z: ctr.z + Math.cos(ga) * PASTURE.r, yaw: ga },
  };
}

/** Is (x, z) inside the paddock (with a margin, metres)? */
export function insidePasture(f: PastureFence, x: number, z: number, margin = 0): boolean {
  return Math.hypot(x - f.cx, z - f.cz) < PASTURE.r - margin;
}

/** The retired horses' graze ring stays well inside the fence. */
export const PASTURE_CLEAR = PASTURE.r - RETIRE.roamM;

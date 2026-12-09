/**
 * WORLD W71 (S-b59c3af): a wake round a wading kid's legs that trails downstream — so the family SEES the river push
 * on them (W36 current) the way the W46 leaves show its flow. Pure: the client draws it (render/world2/croc-ripple.ts).
 *
 * A wake shows while the hero stands (not swimming, not mounted) in RIVER water at least WADE_WAKE.minDepth deep with
 * the feet below the surface; it points along the local current and grows with it (mid-river > the edge). The lake
 * has no current, so no wake there.
 */
import type { HeightContext } from '../terrain.ts';
import { riverCurrentAt, RIVER_CURRENT, waterAt } from './water.ts';

export const WADE_WAKE = {
  /** Ankle-deep and up (the shallows' own splash covers less). */
  minDepth: 0.12,
  /** Feet this far above the surface already count as out of the water (a jump, the bridge, the diving stone). */
  feetSlack: 0.05,
} as const;

export interface WadeWake {
  /** Water surface under the hero (m). */
  surface: number;
  /** Downstream unit direction. */
  ux: number;
  uz: number;
  /** 0..1: share of the full mid-river current here. */
  strength: number;
  /** Water depth there (m). */
  depth: number;
}

export interface WakeHero {
  position: { x: number; y: number; z: number };
  swimming?: boolean;
  mounted?: boolean;
  crouching?: boolean;
}

/** The wake at the hero (`position.y` as the game keeps it: 1.0 m above the feet, 0.7 crouched), or null (dry, lake, swimming, riding, standing above the water). */
export function wadeWake(c: HeightContext, p: WakeHero, swimDepth = 1.3): WadeWake | null {
  if (p.swimming || p.mounted || !c.world2) return null;
  const { x, y, z } = p.position;
  const w = waterAt(c, x, z, swimDepth);
  if (w.source !== 'river' || w.kind === 'deep' || !(w.depth >= WADE_WAKE.minDepth)) return null;
  const feet = y - (p.crouching ? 0.7 : 1.0); // position.y sits `foot` above the bed (water.ts applyWater2)
  if (!(feet <= w.surface + WADE_WAKE.feetSlack)) return null;
  const v = riverCurrentAt(c, x, z);
  const sp = Math.hypot(v.x, v.z);
  if (!(sp > 1e-4)) return null;
  return { surface: w.surface, ux: v.x / sp, uz: v.z / sp, strength: Math.min(1, sp / RIVER_CURRENT), depth: w.depth };
}

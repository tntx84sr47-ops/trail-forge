/**
 * GX-FLOW: rivers + lakes on the phone path.
 * Pure (no three.js). Off on Low / software / ?flow=0.
 *
 * #1524 bank mud is the dark damp soil on that PR. The phone lip uses a lighter
 * wet sand so the dry beach does not meet a second black stripe.
 */

/** GFX-GROUND #1524 tgMud — reference only; the lip below is the colour we paint. */
export const BANK_MUD = { r: 0.3, g: 0.22, b: 0.14 } as const;

/** Damp sand between pale dry beach and the water. */
export const WET_SAND = { r: 0.62, g: 0.54, b: 0.4 } as const;

export function flowEnabled(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  search: string,
  enabled = true,
): boolean {
  if (!enabled || soft || q === 'low') return false;
  return !/[?&]flow=0(?:&|$)/.test(search);
}

/** Planar tree/bank reflection + bed refraction: High and Ultra only. Medium keeps the pano. */
export function reflectTier(q: 'low' | 'medium' | 'high' | 'ultra'): boolean {
  return q === 'high' || q === 'ultra';
}

/** GX-FLOW2 aux totals (e2e, High, world=2) — baseline before the cheap pass. */
export const FLOW2_AUX = { draws: 72, tris: 468_104, passes: 2 } as const;

/** Metres of camera travel that forces a fresh mirror. */
export const MIRROR_MOVE_M = 0.55;

/** Rough phone ms from SwiftShader aux triangle ratio (FLOW2 ≈ 2.8 ms estimated). */
export function estimatePhoneMs(auxTris: number, baselineTris = FLOW2_AUX.tris, baselineMs = 2.8): number {
  return (auxTris / Math.max(1, baselineTris)) * baselineMs;
}

export function phoneFlow(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  search: string,
  enabled = true,
): number {
  return flowEnabled(q, soft, search, enabled) ? 1 : 0;
}

/** Metres of drop per metre along the ribbon that counts as a rapid. */
export const RAPID_SLOPE = 0.085;

export function ribbonSlope(dy: number, run: number): number {
  return Math.abs(dy) / Math.max(0.05, run);
}

export function isRapid(dy: number, run: number): boolean {
  return ribbonSlope(dy, run) >= RAPID_SLOPE;
}

/** Depth proxy in a river ribbon: 0 at the bank, ~half-width in the middle. */
export function riverDepthM(edge: number, half: number): number {
  return (1 - Math.min(1, Math.abs(edge))) * Math.max(0, half) * 0.55;
}

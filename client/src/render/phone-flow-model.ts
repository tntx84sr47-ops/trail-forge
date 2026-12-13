/**
 * GX-FLOW: rivers + lakes on the phone path — depth tint, pano glint, flow,
 * shoreline foam that meets GFX-GROUND #1524 wet banks (mud 0.30, 0.22, 0.14).
 * Pure (no three.js). Off on Low / software / ?flow=0.
 */

/** Same mud as GFX-GROUND GROUND_FRAG tgMud — do not edit that file; match here. */
export const BANK_MUD = { r: 0.3, g: 0.22, b: 0.14 } as const;

export function flowEnabled(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  search: string,
  enabled = true,
): boolean {
  if (!enabled || soft || q === 'low') return false;
  return !/[?&]flow=0(?:&|$)/.test(search);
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

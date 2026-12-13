/**
 * GFX-4 loot glow — pure rules (no three.js). A pile on the ground shows the quality of the unique item in it: the ring under
 * the pile takes the grade colour of the item UI, and Superior and better send up a soft light beam (taller for Masterwork and
 * Legendary) with a gentle pulse, so a boss reward reads from across the clearing. Plain resource piles keep today's look.
 */

/** Grade colours, the same as the item UI (client/src/ui/panels/items-art.ts GRADE_COLORS). */
export const GRADE_HEX = [0xa49d88, 0x8db789, 0x82b9d7, 0xc2a1dc, 0xe8bd68] as const;
/** Beam colours: the same hues, more saturated, so an additive beam over bright sand still reads as blue / violet / gold. */
export const BEAM_HEX = [0xa49d88, 0x7fcf6f, 0x4aa8ff, 0xb46cff, 0xffb22e] as const;
/** Today's ring colour for plain piles (no unique item). */
export const PLAIN_RING = 0xfff1b0;

export interface GlowLook {
  /** grade 0..4, or -1 for a plain pile */
  grade: number;
  ring: number;
  ringOpacity: number;
  /** beam height in metres; 0 = no beam */
  beam: number;
}

export interface DropLike {
  row?: { g?: number } | undefined;
}

/** The grade of the unique item in a pile, or -1 for a plain pile. */
export function dropGrade(d: DropLike): number {
  if (!d.row) return -1;
  const g = Math.round(d.row.g ?? 0);
  return Math.max(0, Math.min(4, g));
}

const BEAM = [0, 0, 1.8, 2.6, 3.6];

export function glowLook(grade: number): GlowLook {
  if (grade < 0) return { grade: -1, ring: PLAIN_RING, ringOpacity: 0.55, beam: 0 };
  const g = Math.max(0, Math.min(4, Math.round(grade)));
  return { grade: g, ring: GRADE_HEX[g]!, ringOpacity: g >= 2 ? 0.85 : 0.7, beam: BEAM[g]! };
}

/** Beam opacity over time: a slow breath, a little livelier for Legendary; never fully off. */
export function beamOpacity(grade: number, time: number): number {
  const base = grade >= 4 ? 0.5 : grade >= 3 ? 0.42 : 0.34;
  const speed = grade >= 4 ? 2.2 : 1.4;
  return base * (0.78 + 0.22 * Math.sin(time * speed));
}

/** Vertical fade of the beam texture: bright at the ground, gone at the top (v = 0 bottom, 1 top). */
export const beamFade = (v: number): number => Math.pow(Math.max(0, 1 - v), 1.6) * Math.min(1, v * 12 + 0.25);

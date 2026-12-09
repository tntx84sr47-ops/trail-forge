/**
 * S-cc5e354 — on Low graphics (and battery saver / software rendering: `Profile.soft`) the screen is drawn at pixel
 * ratio 1 with no bloom, so the small dizzy and hit stars over a boss shrink to a few dim pixels. There they are drawn
 * LOW_SCALE times bigger in brighter, saturated colours that skip tone mapping (exact colour on screen). Pure (no three.js): dizzy-stars.ts reads it every frame, so a switch of
 * the graphics setting (or Auto stepping down) shows at once.
 */
export const LOW_SCALE = 1.45;
export const STAR_COLOR = 0xffe08a;
export const STAR_COLOR_LOW = 0xfff03a; // saturated bright yellow: near-white washed out against a pale sky on Low
export const HIT_COLOR = 0xffb030;
export const HIT_COLOR_LOW = 0xffbe2e;

export interface StarLook { scale: number; star: number; hit: number; low: boolean }

export function starLook(p: { soft: boolean } | null | undefined): StarLook {
  const low = !!p?.soft;
  return low ? { scale: LOW_SCALE, star: STAR_COLOR_LOW, hit: HIT_COLOR_LOW, low } : { scale: 1, star: STAR_COLOR, hit: HIT_COLOR, low };
}

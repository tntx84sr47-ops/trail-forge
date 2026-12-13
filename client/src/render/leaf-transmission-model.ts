/**
 * GX-LEAF: how strong sun-through-leaf transmission is.
 * Pure (no three.js) so root tests can lock the curve.
 *
 * GFX-02 already does this on the optional ground-cover mesh (`?gfx=1` only):
 * a backlight lobe, stronger toward the tip, dimmed by night and rain.
 * That mesh also spawns a 1000-instance leaf-litter batch. This curve drives
 * the same term on the grass and tree materials the phone already draws.
 * Low, software GL, and battery saver stay at 0 so the picture does not change there.
 */

export type LeafQ = 'low' | 'medium' | 'high' | 'ultra';

export interface LeafGain {
  /** Multiplier on the backlight lobe. 0 leaves the fragment unchanged. */
  gain: number;
}

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

/** GFX-02 day factor: 0 at night, 1 at noon. */
export function leafSunHeight(timeOfDay: number): number {
  return Math.max(0, Math.sin((timeOfDay - 0.25) * Math.PI * 2));
}

/** `?leaf=0` restores the flat look. */
export function leafOptOut(search: string): boolean {
  return /[?&]leaf=0(?:&|$)/.test(search);
}

/**
 * Same software-GL rule as the phone path in main.ts.
 * `?gpu=1` is the real phone path even when the test browser is SwiftShader.
 */
export function leafSoftware(search: string, renderer: string, ua: string): boolean {
  if (new URLSearchParams(search).has('gpu')) return false;
  return /swiftshader|llvmpipe|software/i.test(renderer) || ua.includes('HeadlessChrome');
}

/**
 * Wind cache keys for the default meadow and the forest crowns.
 * Grass is `tfwind-g…`. Tree crowns are the shared wind material at height 7
 * (`tfwind-f-7-…`); forest bushes and plants are height 1.6.
 * The `?gfx=1` cover appends `|cover-…-transmission` and keeps its own copy,
 * so it is not patched twice. Litter is a separate mesh and is not a wind key.
 */
export function foliageWindKey(key: string): boolean {
  if (!key || key.includes('transmission')) return false;
  return key.startsWith('tfwind-g') || key.startsWith('tfwind-f-7-') || key.startsWith('tfwind-f-1.6-');
}

/**
 * High noon, clear, is 0.55. GFX-02 used 0.14 on a close cover clump.
 * Default crowns are lit MeshStandard and a green-vs-bark gate eats part of
 * the lobe, so the phone rim is stronger. The sun-height fade reaches full
 * once the sun is clearly up (`day / 0.18`) and is 0 at night — a low sun
 * behind the trees is when transmission should read, not when it should dim.
 */
const RIM = 0.55;

export function leafTransmission(
  q: LeafQ,
  opts: { soft: boolean; saver: boolean; day: number; rain: number; enabled: boolean },
): LeafGain {
  if (!opts.enabled || opts.soft || opts.saver || q === 'low') return { gain: 0 };
  const day = clamp01(opts.day);
  const rain = clamp01(opts.rain);
  const lit = day <= 0 ? 0 : Math.min(1, day / 0.18);
  const tier = q === 'medium' ? 0.8 : q === 'ultra' ? 1.15 : 1;
  const gain = RIM * tier * lit * (1 - 0.45 * rain);
  return { gain: Math.round(gain * 1e5) / 1e5 };
}

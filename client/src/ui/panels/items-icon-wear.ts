/**
 * GFX-45 (ITEMS/GFX) «the icon shows wear»: a tool or garment in the bag, on the worn sheet, at the repair bench or on
 * the exchange looks as used as it is in the hand (GFX-15) and on the body (GFX-16). Same rule as the 3D look
 * (held-look-model toolLook): a fresh and a half-used item look the same; below half the metal pits with rust and soft
 * goods (leather, cloth, wood) pick up grime and fade toward dust; a broken item (0) is fully rusted / faded and gets a
 * crack. Pure (no DOM): items-art.ts turns it into one overlay masked by the icon's own silhouette — zero draw calls.
 */
import { toolLook } from '../../actors/held-look-model.ts';

/** Items whose look is mostly metal (rust); everything else wears as leather / cloth / wood (grime + fade). */
export const METAL_ICON: ReadonlySet<string> = new Set(['axe', 'pick', 'sickle', 'hammer', 'iron_stirrups', 'iron_shoes', 'studded_shoes']);

export type IconWear = {
  kind: 'metal' | 'soft';
  /** 0..1 rust speckle strength (metal). */
  rust: number;
  /** 0..1 grime darkening (both kinds; soft goods mostly). */
  grime: number;
  /** 0..1 fade toward dust (soft goods). */
  fade: number;
  /** A crack across the icon (broken). */
  crack: boolean;
  /** 0 fresh … 3 broken: a coarse band for tests, CSS classes and caching. */
  band: 0 | 1 | 2 | 3;
};

/** The icon wear of an item at `dur` of `max`; null when it shows none (no durability, or above half). */
export function iconWear(id: string, dur: number | undefined, max: number): IconWear | null {
  if (dur === undefined || !(max > 0)) return null;
  const cond = Math.max(0, Math.min(1, dur / max));
  if (cond >= 0.5) return null;
  const look = toolLook(0, cond);
  const wear = Math.min(1, (0.5 - cond) / 0.5); // 0 at half … 1 at zero
  const metal = METAL_ICON.has(id);
  const broken = dur <= 0;
  const band: IconWear['band'] = broken ? 3 : cond < 0.2 ? 2 : 1;
  // the 3D grime / fade are subtle on a lit model; an icon is tiny and flat, so the overlay is a little stronger
  return {
    kind: metal ? 'metal' : 'soft',
    rust: metal ? Math.min(1, 0.25 + look.rust * 0.75) : 0,
    grime: Math.min(1, look.grime * (metal ? 0.9 : 1.4) + (broken ? 0.15 : 0)),
    fade: metal ? 0 : Math.min(1, 0.2 + wear * 0.6),
    crack: broken,
    band,
  };
}

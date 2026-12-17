/**
 * GFX-47 (ITEMS/GFX): the pure part of items-hotbar-wear.ts (no DOM, no i18n, so root tests can import it anywhere):
 * the slot band of a condition, the strip colours and the off switch.
 */
/** 0 fresh (≥ 50 %), 1 below half, 2 ≤ 25 %, 3 ≤ 10 %, 4 broken. */
export function slotBand(cond: number | null | undefined): 0 | 1 | 2 | 3 | 4 {
  if (cond === null || cond === undefined || cond >= 0.5) return 0;
  if (cond <= 0) return 4;
  return cond <= 0.1 ? 3 : cond <= 0.25 ? 2 : 1;
}

export const STRIP = ['', '#d8b24a', '#e08a3a', '#d9544d', '#d9544d'] as const;

export function hotbarWearOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('hotbarwear') !== '0';
}

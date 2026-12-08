/**
 * S-bec0ae1 — a parent setting to reset the one-time combat hints for a new child on the same tablet: the first-fight
 * hint, the amber-reticle line, "where is the sling", the take-turns tip (its 2-per-device cap) the Hardcore dusk hint (S-ff70957) and the bolder-danger-zones line (S-be00b74). Clears their device
 * keys and bumps an epoch that the live hint objects check, so the hints come back in this session without a reload.
 * A new one-time combat hint key goes into client/src/start/hint-scope.ts HINT_KEYS only (S-6b0a502; a test checks).
 */
import { HINT_KEYS } from '../start/hint-scope.ts';

/** S-6b0a502: hint-scope HINT_KEYS (per-person hints) is the one list; the reset takes every key there but these. */
export const NOT_COMBAT_HINTS: readonly string[] = ['tf.cutscenes.seen'];
export const ONE_TIME_HINT_KEYS: readonly string[] = HINT_KEYS.filter((k) => !NOT_COMBAT_HINTS.includes(k));
export const hintEpoch = { n: 0 };

export function resetCombatHints(store: Pick<Storage, 'removeItem'> | null = typeof localStorage !== 'undefined' ? localStorage : null): number {
  let cleared = 0;
  for (const k of ONE_TIME_HINT_KEYS) {
    try {
      store?.removeItem(k);
      cleared++;
    } catch {
      /* blocked storage: the epoch still resets this session */
    }
  }
  hintEpoch.n++;
  return cleared;
}

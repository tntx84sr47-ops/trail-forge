/**
 * S-bec0ae1 — a parent setting to reset the one-time combat hints for a new child on the same tablet: the first-fight
 * hint, the amber-reticle line, "where is the sling", the take-turns tip (its 2-per-device cap) the Hardcore dusk hint (S-ff70957) and the bolder-danger-zones line (S-be00b74). Clears their device
 * keys and bumps an epoch that the live hint objects check, so the hints come back in this session without a reload.
 */
export const ONE_TIME_HINT_KEYS: readonly string[] = ['tf.b1.firstFightHint', 'tf.b1.amberHint', 'tf.b1.slingWhere', 'tf.tip.turn.n', 'tf.b1.duskHint.n', 'tf.b1.boldZones'];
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

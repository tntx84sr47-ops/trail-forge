/**
 * G185: ArcheAge-style split — saddlebag (personal mount stash) ≠ trade pack (haul burden).
 * Trade packs live on the player / market.packs and block Dash; they never go in the horse bag.
 * G195: HUD chip copy for the active haul.
 */
import type { GameState } from './types.ts';

/** Inventory / craft token for a hand-carried trade pack crate. */
export const TRADE_PACK_ITEM = 'trade_pack' as const;

/** True if this item id must stay on the hauler (not in the saddlebag). */
export function isTradePackItem(id: string | null | undefined): boolean {
  return id === TRADE_PACK_ITEM;
}

/** Active market trade-pack burden on this player (blocks Dash; separate from saddlebag kg). */
export function hasTradePackBurden(state: GameState, pid: string = state.activeId): boolean {
  return !!state.market?.packs?.[pid];
}

/** Items allowed into the horse saddlebag (excludes trade packs). */
export function canPutInSaddlebag(id: string | null | undefined): boolean {
  if (!id) return false;
  return !isTradePackItem(id);
}

export type PackBurdenHud = {
  key: string;
  qty: number;
  from: string;
  to: string | null;
  /** Stable sig for UI dirty-check. */
  sig: string;
};

/** Snapshot of the hauler's trade pack for mount/travel chrome. */
export function packBurdenHud(
  state: GameState,
  pid: string = state.activeId,
): PackBurdenHud | null {
  const pack = state.market?.packs?.[pid];
  if (!pack) return null;
  const to = pack.to ?? null;
  return {
    key: pack.key,
    qty: pack.qty,
    from: pack.from,
    to,
    sig: `${pack.uid}|${pack.key}|${pack.qty}|${pack.from}|${to ?? ''}`,
  };
}

/** Short chip text: «Груз → lakeside» / «Pack → lakeside». */
export function packBurdenChipText(hud: PackBurdenHud, locale: 'ru' | 'en'): string {
  const dest = hud.to ?? '…';
  return locale === 'ru' ? `Груз → ${dest}` : `Pack → ${dest}`;
}

/**
 * G185: ArcheAge-style split — saddlebag (personal mount stash) ≠ trade pack (haul burden).
 * Trade packs live on the player / market.packs and block Dash; they never go in the horse bag.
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

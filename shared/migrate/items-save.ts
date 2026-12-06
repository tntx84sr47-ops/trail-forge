/**
 * T-18 save hook (ITEMS lane). Restores worn-gear grade/uid/durability, the uid counter and starting-tool wear,
 * then migrates old saves (missing grade → Standard, missing durability → full; nothing is ever removed or downgraded).
 */
import type { GameState } from '../types.ts';
import { migrateItems } from '../repair.ts';
import { normalizeAllExperience } from '../progression.ts';
import { cleanBossPay } from '../loot.ts';
import { cleanCraftQueue } from '../craft-queue.ts';

export function applyItemsSave(state: GameState, partial: Partial<GameState>, clone: <T>(v: T) => T): void {
  if (partial.equipQ && typeof partial.equipQ === 'object') state.equipQ = clone(partial.equipQ);
  else if (partial.equipment) state.equipQ = {}; // old save: equipped pieces get full-condition Standard instances below
  if (typeof partial.itemSeq === 'number' && Number.isFinite(partial.itemSeq)) state.itemSeq = Math.max(state.itemSeq ?? 0, Math.floor(partial.itemSeq));
  if (partial.toolDurability && typeof partial.toolDurability === 'object') state.toolDurability = { ...state.toolDurability, ...clone(partial.toolDurability) };
  if (partial.bossPay && typeof partial.bossPay === 'object') state.bossPay = cleanBossPay(clone(partial.bossPay)); // OD-1b
  state.craftQueue = cleanCraftQueue(clone(partial.craftQueue ?? [])); // IQ1: the queue comes from the save (none saved = empty)
  migrateItems(state);
  normalizeAllExperience(state); // PROGRESSION-2: legacy level/fraction kept (30 288/576 → 491/982), never minted
}

/**
 * G194: resolve worn equipment for a room member from GameState slices.
 * Top-level equipment belongs to activeId; everyone else lives in slices[id].
 */
import type { GameState, GearSlot } from './types.ts';
import type { ItemId } from './data.ts';

export type RemoteGear = {
  equipment: Partial<Record<GearSlot, ItemId | undefined>>;
  grades: Partial<Record<GearSlot, number | undefined>>;
  /** Stable signature for dirty-checking wearGear calls. */
  sig: string;
};

const SLOTS: GearSlot[] = ['head', 'chest', 'legs', 'hands', 'feet', 'bag'];

export function remoteGearOf(state: GameState, playerId: string): RemoteGear | null {
  if (!playerId) return null;
  let equipment: Partial<Record<GearSlot, ItemId | undefined>>;
  let equipQ: GameState['equipQ'];
  if (playerId === state.activeId) {
    equipment = state.equipment ?? {};
    equipQ = state.equipQ;
  } else {
    const slice = state.slices?.[playerId];
    if (!slice) return null;
    equipment = slice.equipment ?? {};
    equipQ = slice.equipQ;
  }
  const grades: Partial<Record<GearSlot, number | undefined>> = {};
  for (const s of SLOTS) {
    const g = equipQ?.[s]?.g;
    if (typeof g === 'number') grades[s] = g;
  }
  const sig = SLOTS.map((s) => `${s}:${equipment[s] ?? ''}:${grades[s] ?? ''}`).join('|');
  return { equipment, grades, sig };
}

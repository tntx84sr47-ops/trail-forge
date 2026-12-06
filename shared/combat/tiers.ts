/**
 * COMBAT C-A2 — device tiers (docs/STRATEGY-2026-12-06.md §2), a shared rules flag enforced by the room server.
 * FULL = PC / tablet with a keyboard, mouse or gamepad: everything, incl. Hardcore PvP (when it goes live).
 * LITE = touch-only phone: gathering, crafting, quests, family, building, trade, calm / capture — never PvP.
 *
 * Rules here:
 * - the client says its tier in the hello; anything but an explicit 'full' is LITE (an old or unknown client never
 *   lands in PvP by accident);
 * - a LITE player can never join a PvP room and is never a valid PvP target;
 * - Hardcore PvE stays open to LITE adults (the owner plays Hardcore on an iPhone; children never enter Hardcore at all,
 *   hub.ts + K7). Whether LITE should also be kept out of Hardcore PvE is a lead/owner call (PR note).
 * - PvP itself is not live: `canHurtPlayer` stays false (hardcore.ts); `pvpTarget` is the tier half of that rule.
 */
import type { GameState } from '../types.ts';
import { ensureCombat } from './mobs.ts';

export type DeviceTier = 'full' | 'lite';

/** The tier a hello claims: only an explicit 'full' counts as FULL. */
export const tierOf = (v: unknown): DeviceTier => (v === 'full' ? 'full' : 'lite');

type TState = ReturnType<typeof ensureCombat> & { tiers?: Record<string, DeviceTier>; pvp?: 1 };
const ts = (state: GameState) => ensureCombat(state) as TState;

/** Remember a member's tier (room join). */
export function setTier(state: GameState, pid: string, tier: DeviceTier): void {
  (ts(state).tiers ??= {})[pid] = tier;
}

/** A member's tier; unknown members are LITE. */
export function tierOfPlayer(state: GameState, pid: string): DeviceTier {
  return state.combat ? ((state.combat as TState).tiers?.[pid] ?? 'lite') : 'lite';
}

/** Mark the world as a PvP room (set by the room on load; no room is PvP yet). */
export function setPvpRoom(state: GameState, on: boolean): void {
  if (on) ts(state).pvp = 1;
  else delete ts(state).pvp;
}

export const isPvpRoom = (state: GameState): boolean => (state.combat as TState | undefined)?.pvp === 1;

/** May this member enter this world? LITE never enters a PvP room. */
export function mayJoin(state: GameState, tier: DeviceTier): boolean {
  return !(isPvpRoom(state) && tier === 'lite');
}

/** Could `target` be hit by another player at all (tier half of the PvP rule)? LITE never; PvP rooms only. */
export function pvpTarget(state: GameState, target: string): boolean {
  return isPvpRoom(state) && tierOfPlayer(state, target) === 'full';
}

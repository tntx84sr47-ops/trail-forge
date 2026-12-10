/**
 * S-1e31130 — a raid on a native village (`nativeAct` act `raid`: smash-and-grab, the target fights back, a nearby village
 * crate / workbench is broken) is Hardcore only (CLAUDE.md: Family and Classic are non-violent), and the crate it breaks
 * spills what it held on the ground around it, as a Hardcore collapse does (WORLD W18 `spillToGround`; the piles never
 * expire), instead of deleting it with the crate (NPC storages follow the players' rules). Pure.
 *
 * S-99d50b1 — hitting a villager (a swing at a hostile one, `nativeAct` act `fight`) takes hp and can defeat (remove) them:
 * Hardcore only too. Before, the swing checked `familyMode` alone, so Classic hurt villagers and `fight` had no check at
 * all; the gentle worlds now get Family's answer: the villager squares up, the player tires, nobody is hurt.
 */
import type { GameEvent, GameState, NpcState, PlacedBuild } from '../types.ts';
import { spillToGround } from '../world/collapse-rules.ts';
import { hardcoreRules } from './rules.ts';

/** Only a Hardcore world allows a raid; the gentle worlds get this line instead. */
export const RAID_REFUSED_KEY = 'toast.native_raid_gentle';

export const raidAllowed = (state: GameState): boolean => hardcoreRules(state);

/** S-99d50b1: a swing at a villager in a gentle world (Family / Classic): no hp lost, the player tires (Family's old answer). */
export const NATIVE_GENTLE_FATIGUE = 12;
export function gentleNativeSwing(state: GameState, n: NpcState, events: GameEvent[]): void {
  n.anim = 'fight';
  state.vitals.fatigue = Math.min(100, state.vitals.fatigue + NATIVE_GENTLE_FATIGUE);
  events.push({ type: 'toast', key: 'toast.fatigue' });
}

/** The raided crate breaks: its contents land as never-expiring piles, then it is removed. Returns how many piles. */
export function breakRaidedCrate(state: GameState, crate: PlacedBuild, heightAt: (x: number, z: number) => number): number {
  const piles = spillToGround(state, crate, heightAt);
  const i = state.builds.indexOf(crate);
  if (i >= 0) state.builds.splice(i, 1);
  return piles;
}

/**
 * CRAFT-2 6.1 item 6 / G-7 follow-up: a child crafting at a bench with a higher-ranked adult beside her.
 * Owner design (the "squire" idea, applied to the workshop): the child learns the trade faster and the job runs a little
 * faster; the adult's own XP and the real craft rules (materials, grades, rolls) are untouched.
 *
 * Pure reads of the room: who is near and online, ranks from shared/shop-work.ts. Nothing is ever taken or minted here:
 *  - benchSpeed: a multiplier (1 or BENCH_SPEED) for the job progress clock of the active member;
 *  - benchXp: bonus trade XP when a unit finishes, only the EXTRA part (MENTOR_MUL - 1) of the child's normal craft XP,
 *    through the same capped shiftXp (stops at SHIFT_RANK_CAP, one toast per new rank).
 */
import type { GameEvent, GameState } from './types.ts';
import { RECIPES } from './data.ts';
import { craftProf } from './professions.ts';
import { MENTOR_MUL, isOnline, mentored, posOf, shiftXp } from './shop-work.ts';

/** How close the adult must stand to the child (metres). */
export const BENCH_REACH = 4;
/** Job clock multiplier for a mentored child (CRAFT-2 design: 15 % faster). */
export const BENCH_SPEED = 1.15;

/** Online members within BENCH_REACH of `pid` (not pid itself). */
export function benchPeers(state: GameState, pid: string): string[] {
  const me = posOf(state, pid);
  if (!me) return [];
  const out: string[] = [];
  for (const q of Object.keys(state.players ?? {})) {
    if (q === pid || !isOnline(state, q)) continue;
    const p = posOf(state, q);
    if (p && Math.hypot(p.x - me.x, p.z - me.z) <= BENCH_REACH) out.push(q);
  }
  return out;
}

/** Is `pid` mentored while crafting `recipeId`: a child, an adult beside her ranks higher in the recipe's trade. */
export function benchMentored(state: GameState, pid: string, recipeId: string): boolean {
  const r = RECIPES.find((x) => x.id === recipeId);
  const p = craftProf(r);
  if (!p) return false;
  return mentored(state, pid, p, benchPeers(state, pid));
}

/** Multiplier for the craft job clock of the active member. */
export function benchSpeed(state: GameState, recipeId: string, pid: string = state.activeId): number {
  return benchMentored(state, pid, recipeId) ? BENCH_SPEED : 1;
}

/** `units` finished under a mentored child's hands: the extra XP on top of the normal craft XP. Returns the XP added. */
export function benchXp(state: GameState, events: GameEvent[], recipeId: string, units: number, pid: string = state.activeId): number {
  if (!(units > 0) || !benchMentored(state, pid, recipeId)) return 0;
  const p = craftProf(RECIPES.find((x) => x.id === recipeId));
  const extra = Math.floor(units) * (MENTOR_MUL - 1);
  shiftXp(state, { events }, pid, p, extra);
  return extra;
}

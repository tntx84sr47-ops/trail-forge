/**
 * WORLD W114 BROOK-BANKS — the forest's test (glb-forest tryPlace): no forest tree stands in the v1 brook, in one of its
 * ponds or with its trunk at the water's very edge. One memo per world; off with ?brook=0 and on v2 (no brook there).
 * The forest asks after a tree's random draws, so every other tree of an existing world keeps its place.
 */
import type { Game } from '@shared/index.ts';
import { v1BrooksOf, type Brook } from '@shared/world/v1-brook.ts';
import { treeInBrook } from '@shared/world/v1-brook-banks.ts';

let memo: { state: unknown; brooks: Brook[] } | null = null;
export const brookKeep = { refused: 0, asked: 0 };
(globalThis as unknown as { __tfBrookKeep?: unknown }).__tfBrookKeep = brookKeep;

/** Would a forest tree at (x, z) stand in the brook's water? */
export function treeInBrookWater(game: Game, x: number, z: number): boolean {
  if (game.state.worldV === 2 || /[?&]brook=0/.test(globalThis.location?.search ?? '')) return false;
  brookKeep.asked++;
  if (memo?.state !== game.state) memo = { state: game.state, brooks: v1BrooksOf(game.state) };
  const hit = treeInBrook(memo.brooks, x, z);
  if (hit) brookKeep.refused++;
  return hit;
}

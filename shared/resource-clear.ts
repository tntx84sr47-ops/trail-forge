/* LIVEOPS W2-02: resource nodes are NOT saved — every load regenerates them from the world seed (create-game.ts
   spawnResources). The W2-02 fix lets low-lying v1 worlds grow their trees / stones / fiber again, so a family that already
   built on that once-empty ground would see a tree or a boulder inside its house. After a save is applied, a natural node
   standing on a player's own piece (not a village's `native` one) is left out. Worlds whose ground was never empty are
   unchanged: building there already went around the nodes. */
import type { GameState } from './types.ts';
import type { ResourceKind } from './data.ts';

const NATURAL: ReadonlySet<ResourceKind> = new Set(['tree', 'stone', 'fiber', 'scrap'] as ResourceKind[]);
/** Half of a build cell plus a trunk: a node closer than this to a piece's centre stands inside it. */
export const CLEAR_R = 1.8;

/** Drops natural nodes standing on a player's build. Returns how many were dropped. */
export function clearNodesUnderBuilds(state: GameState): number {
  const own = (state.builds ?? []).filter((b) => !b.native && Number.isFinite(b.x) && Number.isFinite(b.z));
  if (!own.length || !state.resources?.length) return 0;
  const before = state.resources.length;
  state.resources = state.resources.filter((r) => !NATURAL.has(r.kind) || !own.some((b) => Math.hypot(b.x - r.x, b.z - r.z) < CLEAR_R));
  return before - state.resources.length;
}

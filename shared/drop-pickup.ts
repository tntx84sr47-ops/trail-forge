/**
 * ITEMS — walk-over pickup of ground drops for the ACTIVE member (create-game calls it for the active slot and, through
 * withPlayer, for every other online member of a room: before, only the active slot — the host on the room server —
 * could pick anything up, so a guest's own tree / rock / log piles waited for the host or expired).
 * A drop is taken once: it is removed from state.drops by whoever reaches it first in the tick.
 */
import type { GameEvent, GameState } from './types.ts';
import { addItem } from './inventory.ts';
import { mayPick } from './combat/boss-pile.ts'; // ==== COMBAT ==== CQ4-4 owned boss piles

export const PICK_R = 1.3;
export const PICK_AFTER = 0.7; // seconds after the toss

export function pickupDrops(state: GameState, env: { events: GameEvent[]; bagCap: () => number }): void {
  const drops = state.drops;
  if (!drops?.length) return;
  const p = state.player.position;
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i]!;
    if (d.t < PICK_AFTER || Math.hypot(d.x - p.x, d.z - p.z) > PICK_R) continue;
    if (!mayPick(state, d)) continue; // ==== COMBAT ==== CQ4-4 a boss pile is its owner's
    // a plain drop can only merge into a PLAIN row of its kind (no grade, no unique id); a graded or unique row of the same item does not
    // count, or a full bag grew a row beyond its capacity (Agent04 regression, tests/agent04-pickup-capacity.test.ts)
    if ((d.row || !state.inventory.some((r) => r.id === d.item && r.g === undefined && r.uid === undefined)) && state.inventory.length >= env.bagCap()) {
      if (d.t < 0.8) env.events.push({ type: 'toast', key: 'toast.bag_full' });
      continue;
    }
    if (d.row) {
      if (!state.inventory.some((r) => r.uid === d.row!.uid)) state.inventory.push(d.row);
    } else addItem(state.inventory, d.item as never, d.qty);
    env.events.push({ type: 'fx', name: 'gather', x: d.x, y: d.y + 0.3, z: d.z });
    drops.splice(i, 1);
  }
}

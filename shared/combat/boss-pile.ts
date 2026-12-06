/**
 * LEAD P0-2 — boss loot lies on the ground (owner playtest: "nothing dropped").
 *
 * The OD-1 reward was paid straight into the bag with two toasts, easy to miss behind a dialog. Now the materials and the
 * gear of the player on this phone (the active member, whose steps pick up ground drops) are tossed out of the boss into a
 * small ring of piles at the boss's spot, using the usual walk-over pickup (shared/create-game.ts ground drops):
 * - materials are plain drops, kept past the usual 180 s ground life by `keepBossPiles` (boss loot waits for its player);
 * - the gear piece is a whole row with its uid (`row`), which never expires (ITEMS rule) — a trophy is never lost;
 * - coins still go straight to the purse (no coin pile).
 * Other members (room slices, offline players) keep the direct payment: only the active member walks this state's piles.
 */
import type { GameEvent, GameState, GroundDrop } from '../types.ts';
import type { ItemId } from '../data.ts';
import type { BossReward } from '../loot.ts';
import { itemMax, mintUid } from '../repair.ts';

/** Ring radius of the piles around the boss spot (m): outside a big boss's body, each pile visible, all within a few steps. */
export const PILE_RING = 2.4;

/**
 * Tosses `r.items` and `r.gear` out of the boss at (x, z) for player `pid`. Returns the number of piles.
 * `heightAt` grounds every pile.
 */
export function dropBossPile(state: GameState, pid: string, r: BossReward, x: number, z: number, heightAt: (x: number, z: number) => number, events: GameEvent[], tag = ''): number {
  const drops = (state.drops ??= []);
  const n = r.items.length + (r.gear ? 1 : 0);
  if (!n) return 0;
  const fy = heightAt(x, z) + 2;
  // CQ4: the boss id in the pile id — two bosses finished on the same tick gave the same `bp<tick>_<i>` ids
  const tick = `${state.tickNo ?? 0}${tag ? `_${tag}` : ''}`;
  const at = (i: number) => {
    const a = (i / n) * Math.PI * 2 + 0.4;
    const px = x + Math.cos(a) * PILE_RING, pz = z + Math.sin(a) * PILE_RING;
    return { x: px, y: heightAt(px, pz) + 0.15, z: pz };
  };
  let i = 0;
  for (const it of r.items) {
    const p = at(i);
    drops.push({ id: `bp${tick}_${i}`, item: it.id, qty: it.qty, ...p, fx: x, fy, fz: z, t: 0 } satisfies GroundDrop);
    i++;
  }
  if (r.gear) {
    const p = at(i);
    const row = { id: r.gear.id as ItemId, qty: 1, g: r.gear.g, dur: itemMax(r.gear.id, r.gear.g), uid: mintUid(state), by: pid };
    drops.push({ id: `bp${tick}_${i}`, item: r.gear.id, qty: 1, ...p, fx: x, fy, fz: z, t: 0, row } satisfies GroundDrop);
  }
  events.push({ type: 'toast', key: 'toast.boss_pile', pid } as GameEvent);
  return n;
}

/** Ground drops expire at 180 s (create-game); boss piles (`bp…`) are held below that, so boss loot is never lost. */
export function keepBossPiles(state: GameState): void {
  for (const d of state.drops ?? []) if (d.id.startsWith('bp') && d.t > 170) d.t = 1;
}

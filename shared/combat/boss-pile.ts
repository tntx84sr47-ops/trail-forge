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
 *
 * CQ4-4: every pile carries its owner (`own`). Since rooms let every online member pick up ground drops (ITEMS fix), a
 * guest — already paid straight into the bag — could walk over the host's ring and take the host's trophy. Now only
 * the owner picks up an owned pile (`mayPick`), and drop physics never merges piles of different owners. Old saves'
 * piles have no owner: anyone, as before.
 */
import type { GameEvent, GameState, GroundDrop } from '../types.ts';
import type { ItemId } from '../data.ts';
import type { BossReward } from '../loot.ts';
import { itemMax, mintUid } from '../repair.ts';

/** A ground drop that may belong to one member (boss loot). `offAt` = sim time the owner was first seen offline; `rel` = released to everyone. */
export type OwnedDrop = GroundDrop & { own?: string; offAt?: number; rel?: true };
/** Sim seconds an owner may stay offline before his piles are released to every member (S-12097b3). */
export const RELEASE_SEC = 10 * 60;
/** Owner of a pile, if it has one. */
export const pileOwner = (d: GroundDrop): string | undefined => (d as OwnedDrop).own;
/** May the active member pick this pile up? Owned piles: only their owner. */
export const mayPick = (state: GameState, d: GroundDrop): boolean => {
  const o = pileOwner(d);
  return o === undefined || o === state.activeId;
};
/** May these two piles merge into one? Only when they belong to the same member (or both to nobody). */
export const sameOwner = (a: GroundDrop, b: GroundDrop): boolean => pileOwner(a) === pileOwner(b);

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
    const d: OwnedDrop = { id: `bp${tick}_${i}`, item: it.id, qty: it.qty, ...p, fx: x, fy, fz: z, t: 0, own: pid };
    drops.push(d);
    i++;
  }
  if (r.gear) {
    const p = at(i);
    const row = { id: r.gear.id as ItemId, qty: 1, g: r.gear.g, dur: itemMax(r.gear.id, r.gear.g), uid: mintUid(state), by: pid };
    const d: OwnedDrop = { id: `bp${tick}_${i}`, item: r.gear.id, qty: 1, ...p, fx: x, fy, fz: z, t: 0, row, own: pid };
    drops.push(d);
  }
  events.push({ type: 'toast', key: 'toast.boss_pile', pid } as GameEvent);
  return n;
}

/** Ground drops expire at 180 s (create-game); boss piles (`bp…`) are held below that, so boss loot is never lost. */
export function keepBossPiles(state: GameState, events?: GameEvent[]): void {
  releaseOwnedPiles(state, events);
  for (const d of state.drops ?? []) if (d.id.startsWith('bp') && !(d as OwnedDrop).rel && d.t > 170) d.t = 1;
}

/**
 * S-12097b3: a pile whose owner has been offline for RELEASE_SEC of running world time becomes everyone's (the `own` tag is
 * dropped, `rel` marks it): a family room is not blocked by loot nobody can take. The clock only runs while the world runs
 * and while the owner is not online; the owner coming back resets it. A released pile that is plain stuff then ages out like
 * any ground drop (180 s); a unique gear row never expires (ITEMS rule), so a trophy is never lost. Nothing is minted or deleted.
 */
export function releaseOwnedPiles(state: GameState, events?: GameEvent[]): number {
  const now = state.simTime ?? 0;
  let n = 0;
  for (const d of state.drops ?? []) {
    const o = d as OwnedDrop;
    if (o.own === undefined) continue;
    if (state.players?.[o.own]?.online) {
      if (o.offAt !== undefined) delete o.offAt;
      continue;
    }
    o.offAt ??= now;
    if (now - o.offAt >= RELEASE_SEC) {
      delete o.own;
      delete o.offAt;
      o.rel = true;
      n++;
    }
  }
  if (n && events) events.push({ type: 'toast', key: 'toast.boss_pile_released' } as GameEvent);
  return n;
}

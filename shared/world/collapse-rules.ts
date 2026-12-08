/**
 * W18 (P0 S-d2c2b7c, owner 2026-12-07 batch 1 Q7): Rust-like collapse — remove a support and the part above falls —
 * ONLY in Hardcore. Never in Family or Classic. Items are never deleted by a collapse.
 *
 * Before W18 `settleStructures` (create-game) dropped every unsupported piece in every mode, and a piece that fell or
 * weathered to 0 HP was removed together with whatever its storage held: those items were gone.
 *  - Family / Classic: unsupported pieces stay where they are (the family's bracing holds them); weathering stops at
 *    25 % HP (Family already did; Classic now too), so nothing breaks from decay either.
 *  - Hardcore (the same rule as COMBAT's `hardcoreRules`: adults, Hardcore unlocked, not Family): pieces without support
 *    fall and weathered pieces break, as before, but their contents land as piles on the ground around the piece.
 *    Collapse piles (`cp…`) never expire: `keepCollapsePiles` holds them below the 180 s drop timeout every tick.
 *    Unique or graded items keep their identity (uid, grade, durability, maker) as whole rows.
 */
import type { GameEvent, GameState, GroundDrop, InvStack, PlacedBuild } from '../types.ts';
import { hardcoreRules } from '../combat/rules.ts';
import { maxHp } from '../building.ts';
import { mintUid } from '../repair.ts';

/** Is Rust-like collapse on in this world right now? */
export function collapseAllowed(state: GameState): boolean {
  return hardcoreRules(state as never);
}

/** Lowest HP weathering can take a player piece to: 25 % outside Hardcore (no destruction by decay), 0 in Hardcore. */
export function decayFloor(state: GameState, b: PlacedBuild): number {
  return collapseAllowed(state) ? 0 : maxHp(b.mat) * 0.25;
}

export const COLLAPSE_PILE = { ring: 1.1, prefix: 'cp' } as const;

/** Whatever the piece held lands on the ground around it (never vanishes). Returns how many piles were made. */
export function spillToGround(state: GameState, b: PlacedBuild, heightAt: (x: number, z: number) => number): number {
  const slots: InvStack[] = b.store?.slots ?? [];
  if (!slots.length) return 0;
  const drops = (state.drops ??= []);
  const n = slots.length;
  const fy = heightAt(b.x, b.z) + 1.2;
  const tick = state.tickNo ?? 0;
  slots.forEach((s, i) => {
    const a = (i / n) * Math.PI * 2 + 0.3;
    const x = b.x + Math.cos(a) * COLLAPSE_PILE.ring;
    const z = b.z + Math.sin(a) * COLLAPSE_PILE.ring;
    const d: GroundDrop = { id: `${COLLAPSE_PILE.prefix}${tick}_${b.uid}_${i}`, item: s.id, qty: s.qty, x, y: heightAt(x, z) + 0.15, z, fx: b.x, fy, fz: b.z, t: 0 };
    // unique or graded rows stay whole (a plain row would merge; a graded one needs its own uid to be picked up whole)
    if (s.uid !== undefined || s.g !== undefined || s.dur !== undefined) d.row = { ...s, uid: s.uid ?? mintUid(state) };
    drops.push(d);
  });
  b.store!.slots = [];
  return n;
}

/** Collapse piles never expire (ground drops time out at 180 s in create-game). Called every world tick. */
export function keepCollapsePiles(state: GameState): void {
  for (const d of state.drops ?? []) if (d.id.startsWith(COLLAPSE_PILE.prefix) && d.t > 170) d.t = 1;
}

/**
 * The structure settles after a piece was removed or broke. Hardcore: unsupported pieces fall (repeat until stable),
 * their contents spill to the ground. Family / Classic: nothing falls. Returns how many pieces fell.
 */
export function settleBuilds(
  state: GameState,
  unsupported: (builds: readonly PlacedBuild[]) => PlacedBuild[],
  heightAt: (x: number, z: number) => number,
  events: GameEvent[],
): number {
  if (!collapseAllowed(state)) {
    warnFloating(state, unsupported(state.builds), events); // S-7384c65: nothing falls, but the family learns why it would
    return 0;
  }
  let fallen = 0;
  for (let guard = 0; guard < 8; guard++) {
    const bad = unsupported(state.builds);
    if (!bad.length) break;
    for (const b of bad) {
      events.push({ type: 'fx', name: 'collapse', x: b.x, y: b.y + 1, z: b.z } as GameEvent);
      spillToGround(state, b, heightAt);
      const i = state.builds.findIndex((x) => x.uid === b.uid);
      if (i >= 0) state.builds.splice(i, 1);
      fallen++;
    }
  }
  if (fallen) events.push({ type: 'toast', key: 'toast.collapse', args: { n: fallen } } as GameEvent);
  return fallen;
}

/**
 * S-7384c65 (board P1, tags WORLD/COMBAT): in Family / Classic nothing falls (W18), so kids never learned that a part
 * needs something under it. When a removal or a break leaves pieces without support, each such piece gets a soft
 * dust puff (fx 'nosupport') and one toast «this part has no support — in a Hardcore world it would fall». A piece is
 * told about once; it is told again only after it was supported and then lost support again. Runtime only (not saved).
 */
const floatingTold = new WeakMap<GameState, Set<string>>();
export function warnFloating(state: GameState, bad: readonly PlacedBuild[], events: GameEvent[]): number {
  let told = floatingTold.get(state);
  if (!told) floatingTold.set(state, (told = new Set()));
  const now = new Set(bad.map((b) => b.uid));
  for (const uid of told) if (!now.has(uid)) told.delete(uid); // supported again (or gone): may be told again later
  const fresh = bad.filter((b) => !told!.has(b.uid));
  for (const b of fresh) {
    told.add(b.uid);
    events.push({ type: 'fx', name: 'nosupport', x: b.x, y: b.y + 1, z: b.z } as GameEvent);
  }
  if (fresh.length) events.push({ type: 'toast', key: 'toast.floating', args: { n: fresh.length } } as GameEvent);
  return fresh.length;
}


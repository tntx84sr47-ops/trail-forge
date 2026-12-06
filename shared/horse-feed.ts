/**
 * ITEMS IQ1b — what a horse eats and how much its saddlebag weighs (owner allocation 2026-12-06: "unify player and mount
 * weights, remove implausible horse feeds with safe migration").
 *
 * Before: the mount ate hay, meat, fiber, hide and wood (all the same amount), and the saddlebag used its own crude
 * weights (a regex: anything "wood" 1.2 kg, tools 2.5 kg, the rest 0.8 kg), unrelated to the kg the player's bag shows.
 * The craftable `feed` was made from meat.
 *
 * Now (handled from the ITEMS command hook, so Grok's horse-aa.ts keeps its API):
 *  - a horse eats plant food only: hay (the proper fodder), feed (fiber + vegetable mash), vegetables (carrots, roots)
 *    and fresh fiber (grass, little value); each has its own nourishment;
 *  - a request to feed something it will not eat (the HUD button may still offer meat) gives the best fodder the player
 *    carries instead, and refuses only when there is none — nothing is taken then;
 *  - the saddlebag weighs items with the player's weight table (`unitWeight`), so 10 wood is 8 kg in both bags; an old
 *    save's bag is re-weighed once; nothing in it is ever removed, even if it is now over the limit;
 *  - meat, hide and wood a player already holds are untouched (they were only ever fodder by mistake).
 */
import { AA_HORSE, ensureHorseAa, tamedHorse } from './horse-aa.ts';
import { canPutInSaddlebag } from './horse-pack-split.ts';
import { addItem, plainTotal, takePlain, takeItem, itemQty } from './inventory.ts';
import { unitWeight } from './weight.ts';
import { saddlebagCaps } from './horse-tack.ts';
import type { ItemId } from './data.ts';
import type { GameEvent, GameState, HorseState } from './types.ts';

export type Fodder = { hunger: number; heal: number; stamina: number };
/** Best first. hay matches the old single feed value (38 hunger, 8 hp, 12 stamina). */
export const HORSE_FODDER: Readonly<Record<string, Fodder>> = {
  hay: { hunger: 38, heal: 8, stamina: 12 },
  feed: { hunger: 45, heal: 10, stamina: 18 },
  vegetables: { hunger: 26, heal: 6, stamina: 10 },
  fiber: { hunger: 12, heal: 2, stamina: 4 },
};
export const HORSE_FODDER_IDS = Object.keys(HORSE_FODDER) as readonly string[];
/** Fodder order when the player did not name a valid one: the proper fodder first, fresh grass last. */
const PICK_ORDER = ['hay', 'feed', 'vegetables', 'fiber'];

export const isFodder = (id: unknown): boolean => typeof id === 'string' && id in HORSE_FODDER;

/** The fodder to use for a request: the named one when it is fodder and carried, else the best carried one. */
export function pickFodder(state: GameState, asked: unknown): string | null {
  if (isFodder(asked) && plainTotal(state.inventory, String(asked)) > 0) return String(asked);
  return PICK_ORDER.find((id) => plainTotal(state.inventory, id) > 0) ?? null;
}

/** Feed the tamed horse. Same toast keys as the core command. */
export function horseFeedItems(state: GameState, asked: unknown, events: GameEvent[]): boolean {
  const toast = (key: string) => events.push({ type: 'toast', key });
  const h = tamedHorse(state);
  if (!h) return toast('toast.horse_bag_need'), false;
  ensureHorseAa(h);
  const id = pickFodder(state, asked);
  if (!id) return toast(isFodder(asked) ? 'toast.horse_bag_need' : 'toast.horse_feed_bad'), false;
  const max = h.maxHunger ?? AA_HORSE.maxHunger;
  if ((h.hunger ?? 0) >= max - 0.5) return toast('toast.horse_fed_full'), false;
  if (!takePlain(state.inventory, id, 1)) return toast('toast.horse_bag_need'), false;
  const f = HORSE_FODDER[id]!;
  h.hunger = Math.min(max, (h.hunger ?? 0) + f.hunger);
  h.hp = Math.min(h.maxHp ?? AA_HORSE.maxHp, (h.hp ?? 0) + f.heal);
  h.stamina = Math.min(h.maxStamina ?? AA_HORSE.maxStamina, (h.stamina ?? 0) + f.stamina);
  toast('toast.horse_fed');
  return true;
}

/** Saddlebag kg in the player's units. */
export function saddlebagKg(h: HorseState): number {
  let kg = 0;
  for (const r of h.bag ?? []) kg += unitWeight(r.id) * r.qty;
  return Math.round(kg * 100) / 100;
}
export function reweighSaddlebag(h: HorseState): void {
  ensureHorseAa(h);
  h.bagWeight = saddlebagKg(h);
}

function bagToast(events: GameEvent[], key: string): void {
  events.push({ type: 'toast', key });
}

/** Player bag → saddlebag, weighed with the player's table. */
export function horseBagPutItems(state: GameState, item: unknown, qty: unknown, events: GameEvent[]): boolean {
  const h = tamedHorse(state);
  if (!h) return bagToast(events, 'toast.horse_bag_need'), false;
  reweighSaddlebag(h);
  const id = String(item);
  const n = Math.floor(Number(qty));
  if (!canPutInSaddlebag(id)) return bagToast(events, 'toast.horse_bag_need'), false;
  if (!(n > 0) || plainTotal(state.inventory, id) < n) return bagToast(events, 'toast.horse_bag_need'), false;
  const cap = saddlebagCaps(h); // IQ3: a pack saddle raises the limits
  if ((h.bagWeight ?? 0) + unitWeight(id) * n > cap.kg + 0.01) return bagToast(events, 'toast.horse_bag_heavy'), false;
  if ((h.bag?.length ?? 0) >= cap.slots && !h.bag!.some((r) => r.id === id)) return bagToast(events, 'toast.horse_bag_full'), false;
  if (!takePlain(state.inventory, id, n)) return bagToast(events, 'toast.horse_bag_need'), false;
  addItem(h.bag!, id as ItemId, n);
  reweighSaddlebag(h);
  bagToast(events, 'toast.horse_bag_put');
  return true;
}

/**
 * ITEMS I-C4 — how many of `id` one "whole stack" move into the saddlebag carries: the plain stack in the bag, cut to what
 * the horse can still carry by the same rules horseBagPutItems checks (player kg table, pack-saddle caps, slot count).
 * 0 = nothing fits / not allowed. Used by the PC Shift+click / drag in the saddlebag sheet.
 */
export function saddlebagFits(state: GameState, id: string): number {
  const h = tamedHorse(state);
  if (!h || !canPutInSaddlebag(id)) return 0;
  const have = plainTotal(state.inventory, id as ItemId);
  const cap = saddlebagCaps(h);
  if ((h.bag?.length ?? 0) >= cap.slots && !(h.bag ?? []).some((r) => r.id === id)) return 0;
  const u = unitWeight(id);
  if (!(u > 0)) return have;
  return Math.max(0, Math.min(have, Math.floor((cap.kg + 0.01 - saddlebagKg(h)) / u)));
}

/** Saddlebag → player bag. */
export function horseBagTakeItems(state: GameState, item: unknown, qty: unknown, events: GameEvent[]): boolean {
  const h = tamedHorse(state);
  if (!h?.bag) return bagToast(events, 'toast.horse_bag_need'), false;
  const id = String(item) as ItemId;
  const n = Math.floor(Number(qty));
  if (!(n > 0) || itemQty(h.bag, id) < n || !takeItem(h.bag, id, n)) return bagToast(events, 'toast.horse_bag_need'), false;
  addItem(state.inventory, id, n);
  reweighSaddlebag(h);
  bagToast(events, 'toast.horse_bag_take');
  return true;
}

/** Load hook: re-weigh every owned horse's saddlebag in the shared units (never removes anything). */
export function migrateSaddlebags(state: GameState): void {
  for (const h of state.horses ?? []) if (h.tamed && Array.isArray(h.bag)) reweighSaddlebag(h);
}

/**
 * Save hook: put each saved horse's saddlebag back. Before IQ1b the load restored only `tamed`, so everything stored in
 * the saddlebag was gone after a reload. Rows are kept as saved (plain id + qty); only non-rows and qty ≤ 0 are skipped.
 */
export function restoreSaddlebags(state: GameState, saved: unknown): void {
  if (!Array.isArray(saved)) return;
  for (const s of saved) {
    if (!s || typeof s !== 'object') continue;
    const o = s as { id?: unknown; bag?: unknown };
    const h = (state.horses ?? []).find((x) => x.id === o.id);
    if (!h || !Array.isArray(o.bag)) continue;
    const bag: { id: ItemId; qty: number }[] = [];
    for (const r of o.bag) {
      const row = r as { id?: unknown; qty?: unknown } | null;
      const qty = Math.floor(Number(row?.qty));
      if (row && typeof row.id === 'string' && qty > 0) addItem(bag, row.id as ItemId, qty);
    }
    h.bag = bag;
    reweighSaddlebag(h);
  }
}

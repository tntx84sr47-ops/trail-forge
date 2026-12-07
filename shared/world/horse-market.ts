/**
 * WQ3 H4a — selling a horse to another member of the world, at a stable. The owner puts a stabled horse up for sale with
 * a price (only the owner can, so no horse ever changes hands without its owner choosing it); any other member standing
 * at that stable can inspect it (breed, age, skills, parents, care) and buy it. The money moves in one step: the buyer's
 * coins go straight to the seller (an offline seller gets them in their slice; one who left for good finds them in their
 * box at that village), and the horse becomes the buyer's in the same stall. A listing ends when the horse is sold,
 * taken out, ridden off or withdrawn; a repeated buy (double tap, reconnect, replay) is refused by its txId, so a horse is
 * never sold twice. Coins are never created or destroyed. Numbers are balancing proposals.
 */
import type { GameEvent, GameState, HorseState } from '../types.ts';
import { acct, claimTx, txSeen } from '../market.ts';
import { woBoxPut } from '../contracts.ts';
import { horseAgeYears, horseIdentity, horseLife, horseStage, type HorseListing } from './horse-life.ts';
import { stableAtGate, stables } from './stables.ts';
import { pregnancyOf } from './horse-breed.ts';

export type { HorseListing };

export const HMARKET = {
  minPrice: 5,
  maxPrice: 5000,
  /** At most this many open listings per member. */
  perSeller: 4,
  /** H4b highest stud fee. */
  maxStud: 2000,
} as const;

export type HorseMarketCommand =
  | { type: 'horseList'; horse: string; price: number; txId?: string }
  | { type: 'horseUnlist'; horse: string; txId?: string }
  | { type: 'horseBuy'; horse: string; price: number; txId?: string }
  /** H4b offer a stabled adult stallion at stud for `fee` (null withdraws). */
  | { type: 'horseStud'; horse: string; fee: number | null; txId?: string };

export type HorseMarketResult = 'ok' | 'dup' | 'bad' | 'far' | 'owner' | 'price' | 'coins' | 'young' | 'busy' | 'limit' | 'gone' | 'changed';

export function listings(state: GameState): HorseListing[] {
  return (horseLife(state).market ??= []);
}

export function listingOf(state: GameState, horseId: string): HorseListing | undefined {
  return state.horseLife?.market?.find((l) => l.horse === horseId);
}

const toast = (events: GameEvent[], key: string, args?: Record<string, number>, pid?: string) =>
  events.push(pid ? { type: 'toast', key, args, pid } : { type: 'toast', key, args });

/** Drop listings whose horse is gone, no longer stabled where it was listed, or no longer the seller's. */
export function tidyListings(state: GameState): void {
  const m = state.horseLife?.market;
  if (!m?.length) return;
  for (let i = m.length - 1; i >= 0; i--) {
    const l = m[i]!;
    const id = state.horseLife!.ids[l.horse];
    const h = state.horses.find((q) => q.id === l.horse);
    if (!h || !id || id.owner !== l.seller || id.stable !== l.stable || h.mounted) m.splice(i, 1);
  }
}

function canSell(state: GameState, h: HorseState): HorseMarketResult | null {
  const id = horseIdentity(state, h);
  if (id.owner !== state.activeId) return 'owner';
  if (!id.stable) return 'far';
  const p = state.player.position;
  if (stableAtGate(state, p.x, p.z)?.id !== id.stable) return 'far';
  if (h.mounted) return 'busy';
  if (horseStage(horseAgeYears(state, id)) === 'foal') return 'young';
  if (pregnancyOf(state, h.id)) return 'busy';
  if (state.horseLife?.retired?.[h.id]) return 'busy'; // H6b: a retired horse is never sold
  return null;
}

export function horseList(state: GameState, events: GameEvent[], cmd: Extract<HorseMarketCommand, { type: 'horseList' }>): HorseMarketResult {
  tidyListings(state);
  if (txSeen(state, cmd.txId)) return 'dup';
  const h = state.horses.find((q) => q.id === cmd.horse);
  if (!h) return 'bad';
  const why = canSell(state, h);
  if (why) {
    toast(events, `toast.hmarket_${why}`);
    return why;
  }
  const price = Math.round(Number(cmd.price));
  if (!Number.isFinite(price) || price < HMARKET.minPrice || price > HMARKET.maxPrice) return 'price';
  const m = listings(state);
  const old = m.find((l) => l.horse === h.id);
  if (!old && m.filter((l) => l.seller === state.activeId).length >= HMARKET.perSeller) {
    toast(events, 'toast.hmarket_limit', { n: HMARKET.perSeller });
    return 'limit';
  }
  claimTx(state, cmd.txId);
  if (old) old.price = price;
  else m.push({ horse: h.id, seller: state.activeId, price, stable: horseIdentity(state, h).stable!, at: state.simTime });
  toast(events, 'toast.hmarket_listed', { n: price });
  return 'ok';
}

export function horseUnlist(state: GameState, events: GameEvent[], cmd: Extract<HorseMarketCommand, { type: 'horseUnlist' }>): HorseMarketResult {
  if (txSeen(state, cmd.txId)) return 'dup';
  const m = listings(state);
  const i = m.findIndex((l) => l.horse === cmd.horse && l.seller === state.activeId);
  if (i < 0) return 'bad';
  claimTx(state, cmd.txId);
  m.splice(i, 1);
  toast(events, 'toast.hmarket_unlisted');
  return 'ok';
}

/** Buy a listed horse at the stable you stand at. `price` is the price the buyer saw (a changed price is refused). */
export function horseBuy(state: GameState, events: GameEvent[], cmd: Extract<HorseMarketCommand, { type: 'horseBuy' }>): HorseMarketResult {
  if (txSeen(state, cmd.txId)) return 'dup';
  tidyListings(state);
  const m = listings(state);
  const l = m.find((x) => x.horse === cmd.horse);
  if (!l) {
    toast(events, 'toast.hmarket_gone');
    return 'gone';
  }
  const me = state.activeId;
  if (l.seller === me) return 'owner';
  const p = state.player.position;
  if (stableAtGate(state, p.x, p.z)?.id !== l.stable) {
    toast(events, 'toast.hmarket_far');
    return 'far';
  }
  if (Math.round(Number(cmd.price)) !== l.price) {
    toast(events, 'toast.hmarket_changed', { n: l.price });
    return 'changed';
  }
  if ((state.coins ?? 0) < l.price) {
    toast(events, 'toast.hmarket_coins', { n: l.price });
    return 'coins';
  }
  const h = state.horses.find((q) => q.id === l.horse)!;
  const id = horseIdentity(state, h);
  claimTx(state, cmd.txId);
  // one step: coins buyer → seller, horse seller → buyer, listing closed
  state.coins -= l.price;
  const seller = acct(state, l.seller);
  if (seller) seller.coins += l.price;
  else {
    const v = stables(state).find((s) => s.id === l.stable)?.villageId ?? state.villages[0]?.id ?? '';
    woBoxPut(state, l.seller, v, 'coins', l.price);
  }
  id.owner = me;
  h.follow = 'stay';
  m.splice(m.indexOf(l), 1);
  toast(events, 'toast.hmarket_bought', { n: l.price });
  toast(events, 'toast.hmarket_sold', { n: l.price }, l.seller);
  return 'ok';
}

/** H4b: offer your stallion at stud (another member's mare in the same stable may breed with it for the fee). */
export function horseStud(state: GameState, events: GameEvent[], cmd: Extract<HorseMarketCommand, { type: 'horseStud' }>): HorseMarketResult {
  if (txSeen(state, cmd.txId)) return 'dup';
  const life = horseLife(state);
  const studs = (life.studs ??= []);
  for (let i = studs.length - 1; i >= 0; i--) if (life.ids[studs[i]!.horse]?.owner !== studs[i]!.owner) studs.splice(i, 1);
  const h = state.horses.find((q) => q.id === cmd.horse);
  if (!h) return 'bad';
  const id = horseIdentity(state, h);
  if (id.owner !== state.activeId) return 'owner';
  const i = studs.findIndex((q) => q.horse === h.id);
  if (cmd.fee === null) {
    if (i < 0) return 'bad';
    claimTx(state, cmd.txId);
    studs.splice(i, 1);
    toast(events, 'toast.hmarket_stud_off');
    return 'ok';
  }
  if (id.sex !== 'stallion' || horseStage(horseAgeYears(state, id)) !== 'adult' || life.retired?.[h.id]) {
    toast(events, 'toast.horse_breed_age');
    return 'young';
  }
  const fee = Math.round(Number(cmd.fee));
  if (!Number.isFinite(fee) || fee < HMARKET.minPrice || fee > HMARKET.maxStud) return 'price';
  claimTx(state, cmd.txId);
  if (i >= 0) studs[i]!.fee = fee;
  else studs.push({ horse: h.id, owner: state.activeId, fee });
  toast(events, 'toast.hmarket_stud_on', { n: fee });
  return 'ok';
}

export function horseMarketCommand(state: GameState, events: GameEvent[], cmd: HorseMarketCommand): boolean {
  if (cmd.type === 'horseList') return horseList(state, events, cmd) === 'ok';
  if (cmd.type === 'horseUnlist') return horseUnlist(state, events, cmd) === 'ok';
  if (cmd.type === 'horseBuy') return horseBuy(state, events, cmd) === 'ok';
  if (cmd.type === 'horseStud') return horseStud(state, events, cmd) === 'ok';
  return false;
}

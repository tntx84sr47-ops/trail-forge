/**
 * ITEMS I-G6 — «🍞 Feed the village»: closes the I-E8 loop (a village out of food makes its workshop crews slow) with
 * production. At a village, plain food with a hunger value (bread from the bakery, vegetables …) goes into the village food
 * stock — from the bag or straight from my workshop boxes in that village (nothing carried). One stock «food» is one meat
 * (hunger 15): a bread (45) is 3. The village pays from its own treasury (nothing minted): the market's food sell price for
 * those units, but never more than the goods' usual value after the spread (no coin loop through a cheap food), and the
 * stock cap is respected. (The ledger counts village food as meat: bread becomes the village's meat-equivalent food.) Raises the family's relation with the village like a market sale.
 */
import type { GameEvent, GameState } from './types.ts';
import { ITEMS, type ItemId } from './data.ts';
import { plainTotal, takePlain } from './inventory.ts';
import { itemPrice } from './economy.ts';
import { MARKET_PAD, acct, claimTx, marketBonus, sellQuote, txSeen, villageCanPay, villageMarket, STOCK_ITEM } from './market.ts';
import type { Prod } from './production.ts';
import { takeVillageBoxes, villageBoxTotal } from './production-chain.ts';

/** Hunger of one stock «food» (= one meat). */
export const FEED_HUNGER = 15;
/** Most items one delivery takes. */
export const FEED_MAX = 100;
const SPREAD_CAP = 0.85;

export type FeedCommand = { type: 'feedVillage'; villageId: string; item: string; qty: number; src?: 'box'; txId?: string };
export type FeedResult = 'ok' | 'dup' | 'bad' | 'far' | 'need' | 'full' | 'poor';

interface Env {
  events: GameEvent[];
}
const toast = (env: Env, key: string, args?: Record<string, string | number>, pid?: string) =>
  env.events.push(pid ? { type: 'toast', key, args, pid } : { type: 'toast', key, args });

/** Stock food units one item gives (0 = not village food). Meat is the village's own trade good: sold at the counter. */
export function feedUnits(item: string): number {
  if (item === STOCK_ITEM.food) return 0;
  const h = (ITEMS[item as ItemId] as { use?: { hunger?: number } } | undefined)?.use?.hunger ?? 0;
  return Math.floor(h / FEED_HUNGER);
}

export interface FeedQuote {
  ok: boolean;
  reason?: FeedResult;
  /** Items taken (≤ asked: the stock cap may take fewer). */
  qty: number;
  /** Stock food added. */
  food: number;
  /** Coins the village pays. */
  pay: number;
  /** What I have of it at the source. */
  have: number;
}

export function feedQuote(state: GameState, villageId: string, item: string, qty: number, src?: 'box'): FeedQuote {
  const m = villageMarket(state, villageId);
  const per = feedUnits(item);
  const pp = (state.market as { prod?: Parameters<typeof villageBoxTotal>[0] } | undefined)?.prod;
  const have = src === 'box' ? villageBoxTotal(pp, state.activeId, villageId, item) : plainTotal(state.inventory, item as ItemId);
  const q: FeedQuote = { ok: false, qty: 0, food: 0, pay: 0, have };
  if (!m || per <= 0 || !Number.isInteger(qty) || qty < 1 || qty > FEED_MAX || (src !== undefined && src !== 'box')) return { ...q, reason: 'bad' };
  const d = Math.hypot(m.center.x - state.player.position.x, m.center.z - state.player.position.z);
  if (d > m.radius + MARKET_PAD) return { ...q, reason: 'far' };
  const room = Math.floor((m.cap - m.stock.food) / per);
  const n = Math.min(qty, room);
  if (n < 1) return { ...q, reason: 'full' };
  const food = n * per;
  const pay = Math.min(sellQuote(m, 'food', food, marketBonus(state)), Math.floor(itemPrice(item) * n * SPREAD_CAP));
  const out = { ...q, qty: n, food, pay };
  if (have < n) return { ...out, reason: 'need' };
  if (!villageCanPay(m, pay)) return { ...out, reason: 'poor' };
  return { ...out, ok: true };
}

export function feedVillage(state: GameState, env: Env, cmd: FeedCommand): FeedResult {
  const pid = state.activeId;
  if (typeof cmd.villageId !== 'string' || typeof cmd.item !== 'string') return 'bad';
  if (txSeen(state, cmd.txId)) return 'dup';
  const q = feedQuote(state, cmd.villageId, cmd.item, cmd.qty, cmd.src);
  if (!q.ok) {
    if (q.reason === 'far') toast(env, 'toast.market_far', undefined, pid);
    else if (q.reason === 'full') toast(env, 'toast.market_full', undefined, pid);
    else if (q.reason === 'poor') toast(env, 'toast.market_no_coins', { coins: Math.floor(villageMarket(state, cmd.villageId)?.stock.coins ?? 0) }, pid);
    else if (q.reason === 'need') toast(env, 'toast.need', undefined, pid);
    return q.reason ?? 'bad';
  }
  const prod = (state.market as { prod?: Prod } | undefined)?.prod;
  const ok = cmd.src === 'box' ? !!prod && takeVillageBoxes(prod, pid, cmd.villageId, { [cmd.item]: q.qty }) : takePlain(state.inventory, cmd.item as ItemId, q.qty);
  if (!ok) return 'need';
  claimTx(state, cmd.txId);
  const m = villageMarket(state, cmd.villageId)!;
  m.stock.food += q.food;
  m.stock.coins -= q.pay;
  state.coins += q.pay;
  const v = state.villages.find((x) => x.id === cmd.villageId);
  if (v) v.relations.player = Math.min(100, (v.relations.player ?? 0) + 2);
  toast(env, 'toast.village_fed', { n: q.qty, item: cmd.item, coins: q.pay }, pid);
  return 'ok';
}

/** I-G8: under this many days a village counts as hungry (kid «give bread» tile, red food bar). */
export const FOOD_LOW_DAYS = 3;
/** I-G8: the village food store and how many days it lasts (the villages sim's foodDays). Read model. */
export interface VillageFood {
  food: number;
  cap: number;
  days: number;
  /** The crews eat from an empty store (I-E8) or it lasts under FOOD_LOW_DAYS. */
  low: boolean;
}
export function villageFood(state: GameState, villageId: string): VillageFood | null {
  const v = state.villages.find((x) => x.id === villageId);
  if (!v) return null;
  const food = Math.floor(v.stock.food ?? 0);
  const days = Math.max(0, Math.floor(v.foodDays ?? 0));
  return { food, cap: v.stockCap, days, low: food < 1 || days < FOOD_LOW_DAYS };
}
/** I-G8: the «keep fed» target a food chain's last step gets by default. */
export const CHAIN_FEED = 40;

/** I-G7: the highest «keep the village food ≥ N» an order may ask. */
export const FEED_TARGET_MAX = 500;
export function feedTargetOf(x: unknown): number | null {
  if (x === undefined) return 0;
  return typeof x === 'number' && Number.isInteger(x) && x >= 1 && x <= FEED_TARGET_MAX ? x : null;
}

/**
 * I-G7 keep the village fed: from the owner's box at `site`, move `item` into the village food store while it holds less than
 * `target`; the owner is paid like I-G6 (no skill bonus: nobody stands at the counter), even offline (acct). Nothing moves
 * if the village cannot pay or the store is full. Returns what was delivered.
 */
export function autoFeed(state: GameState, p: Prod, pid: string, site: string, v: string, item: string, target: number, env: Env): { n: number; pay: number } | null {
  const m = villageMarket(state, v);
  const per = feedUnits(item);
  const a = acct(state, pid);
  if (!m || !a || per <= 0 || m.stock.food >= target) return null;
  const box = p.box[pid]?.[site];
  const have = box?.[item] ?? 0;
  const n = Math.min(Math.ceil((target - m.stock.food) / per), Math.floor((m.cap - m.stock.food) / per), have, FEED_MAX);
  if (!box || n < 1) return null;
  const pay = Math.min(sellQuote(m, 'food', n * per, 0), Math.floor(itemPrice(item) * n * SPREAD_CAP));
  if (!villageCanPay(m, pay)) return null;
  box[item] = have - n;
  if (!box[item]) delete box[item];
  if (!Object.keys(box).length) delete p.box[pid]![site];
  if (!Object.keys(p.box[pid]!).length) delete p.box[pid];
  m.stock.food += n * per;
  m.stock.coins -= pay;
  a.coins += pay;
  toast(env, 'toast.village_fed', { n, item, coins: pay }, pid);
  return { n, pay };
}

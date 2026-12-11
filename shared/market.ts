/**
 * E1: trade and economy on the server. One set of rules for players and villages:
 * - live prices from the real stock of a village (single adapter `villageMarket`, replaced when W1 containers arrive);
 * - trade packs (ArcheAge-style hauling) between villages, heavy on foot, free to rob only in Hardcore;
 * - atomic player-to-player exchange, family wallet/store, parcels to a village chest;
 * - every money move is one command with an optional unique `txId`; a repeated id changes nothing.
 * Deterministic: no random numbers, only state and sim time. Three-free, so vitest imports it directly.
 */
import { logItemGift } from './gift-log.ts'; // ==== ITEMS ==== I-D11
import { tickBook } from './orderbook.ts';
import { tickJobs } from './production.ts';
import { tickContracts } from './contracts.ts';
import { tickFreight } from './freight.ts';
import { tickShops } from './shops.ts'; // ==== LEAD ==== G-3 player stalls
import { resalePayAt } from './resale.ts'; // I7a: a counter item never costs less than a trader pays for it back
import type { GameEvent, GameState, InvStack } from './types.ts';
import { ITEMS, type ItemId } from './data.ts';
import { addGradedStack, addItem, findUid, gradedTotal, isGrade, itemQty, putUnique, rowsAfter, takeGradedStack, takeItem, takeUid } from './inventory.ts';
import { priceFor } from './villages/catalog.ts';
import { can } from './rights.ts';
import type { StockKey, VillageStock } from './villages/types.ts';
import { regionalMul, CARAVAN_BONUS, CART_REACH } from './trade-route.ts';
import { courierDelivered } from './courier.ts'; // ==== LEAD ==== G-8b
import { sellableAmount, traderPay } from './economy.ts';
import { skillEffects } from './skills.ts';
import { seasonalQuoteMulAt } from './liveops/seasonal-market.ts';

export const TRADE_KEYS = ['wood', 'stone', 'fiber', 'food', 'hide', 'tools', 'goods'] as const;
export type TradeKey = (typeof TRADE_KEYS)[number];

/** Which inventory item stands for a village stock key. */
export const STOCK_ITEM: Record<TradeKey, ItemId> = {
  wood: 'wood',
  stone: 'stone',
  fiber: 'fiber',
  food: 'meat',
  hide: 'hide',
  tools: 'hammer',
  goods: 'scrap',
};

/** Market fee on both sides: buying costs mid*(1+S), selling pays mid*(1-S). A buy→sell loop never profits. */
export const SPREAD = 0.12;
/** Skill and caravan bonuses on the plain market are capped under the spread, so the loop stays closed. */
export const MAX_MARKET_BONUS = SPREAD * 0.9;
export const MARKET_PAD = 12;

export const PACK_UNITS = 10;
export const PACK_LP = 5;
export const PACK_MIN_DIST = 40;
export const PACK_DIST_DIV = 160;
export const PACK_DIST_CAP = 400;
export const PACK_SPEED_FOOT = 0.6;
export const PACK_SPEED_MOUNTED = 0.92;
export const PACK_SPEED_CART = 0.95;
export const STEAL_R = 2.5;

export const EXCHANGE_R = 12;
export const EXCHANGE_KEEP_R = 20;
export const EXCHANGE_IDLE_SEC = 120;
export const EXCHANGE_MAX_KINDS = 8;
export const POSTAGE = 2;
export const PARCELS_PER_VILLAGE = 20;
export const SEEN_CAP = 256;

export interface TradePack {
  uid: string;
  key: TradeKey;
  qty: number;
  from: string;
  /** G143: village id chosen at Buy — Deliver only pays here. */
  to?: string;
  paid: number;
  t0: number;
}

export interface Offer {
  coins: number;
  items: Record<string, number>;
  /** T-18: unique items offered by uid (grade, durability, maker travel with them). */
  uids?: string[];
  /** I9c: graded stacks offered (crops); the grade travels with them. */
  graded?: Array<{ id: string; g: number; qty: number }>;
  /** B4: display snapshot of the offered unique rows, so the partner sees grade / condition before confirming (not authoritative). */
  view?: Array<{ uid: string; id: string; g?: number; dur?: number; by?: string }>;
}

export interface Exchange {
  id: string;
  a: string;
  b: string;
  offer: Record<string, Offer>;
  ok: Record<string, boolean>;
  rev: number;
  t: number;
}

export interface Parcel {
  id: string;
  village: string;
  from: string;
  to: string;
  item: string;
  qty: number;
  t: number;
  /** T-18: a unique item travels whole (uid, grade, durability, maker). */
  row?: InvStack;
}

export interface MarketState {
  seq: number;
  seen: string[];
  packs: Record<string, TradePack>;
  trades: Record<string, Exchange>;
  family: { coins: number; items: Record<string, number>; uniq?: InvStack[]; /** I9b: graded stacks (crops), grade kept. */ graded?: InvStack[] };
  parcels: Parcel[];
  /** E02: per-member replay guard that outlives the global ring (see claimTx). */
  seenBy?: Record<string, SeenBy>;
  /** E12b: units of each item sold to wandering traders recently, world-wide (economy.ts traderSat / traderSold). */
  trader?: Record<string, { s: number; t: number }>;
  /** W2-07 s3: uids of like-new tools a village bought (they became plain stock); the last UID_OUT_KEEP, for the ledger. */
  uidOut?: string[];
}

/** E02: the member's last SEEN_PER txIds and the newest client time of any id pushed out of that window. */
export interface SeenBy {
  ids: string[];
  low: number;
}
export const SEEN_PER = 64;

/** Client txIds are `<pid>.<ms base36>.<n>.<rand>` (e1-ui tx()). Anything else (tests, old clients) uses the global ring only. */
export function parseTx(txId: string): { pid: string; t: number } | null {
  const parts = txId.split('.');
  if (parts.length < 4) return null;
  const t = parseInt(parts[parts.length - 3]!, 36);
  const pid = parts.slice(0, -3).join('.');
  return pid && Number.isFinite(t) && t > 0 ? { pid, t } : null;
}

/** The per-member entry, only when the txId names the member who sent it (nobody can move someone else's watermark). */
function txOwn(state: GameState, m: MarketState, txId: string): { p: { pid: string; t: number }; by: SeenBy | undefined } | null {
  const p = parseTx(txId);
  if (!p || p.pid !== state.activeId) return null;
  return { p, by: m.seenBy?.[p.pid] };
}

export function initialMarket(): MarketState {
  return { seq: 0, seen: [], packs: {}, trades: {}, family: { coins: 0, items: {} }, parcels: [] };
}

export function ensureMarket(state: GameState): MarketState {
  const cur = (state as { market?: Partial<MarketState> }).market;
  if (
    cur &&
    typeof cur.seq === 'number' &&
    Array.isArray(cur.seen) &&
    Array.isArray(cur.parcels) &&
    cur.packs &&
    cur.trades &&
    cur.family
  )
    return cur as MarketState;
  const m = cur ?? {};
  const out: MarketState = {
    seq: Number.isFinite(m.seq) ? (m.seq as number) : 0,
    seen: Array.isArray(m.seen) ? m.seen.filter((x) => typeof x === 'string').slice(-SEEN_CAP) : [],
    packs: m.packs && typeof m.packs === 'object' ? m.packs : {},
    trades: m.trades && typeof m.trades === 'object' ? m.trades : {},
    family: { coins: Math.max(0, Math.floor(m.family?.coins ?? 0)), items: { ...(m.family?.items ?? {}) }, ...(Array.isArray(m.family?.uniq) ? { uniq: m.family!.uniq } : {}) },
    parcels: Array.isArray(m.parcels) ? m.parcels : [],
    ...((m as { book?: unknown }).book ? { book: (m as { book?: unknown }).book } : {}), // E05: never drop escrow on a rebuild
    ...(m.seenBy && typeof m.seenBy === 'object' ? { seenBy: m.seenBy } : {}), // E02: keep the replay guard
    ...((m as { prod?: unknown }).prod ? { prod: (m as { prod?: unknown }).prod } : {}), // E08: never drop reserved inputs / wages
    ...((m as { wo?: unknown }).wo ? { wo: (m as { wo?: unknown }).wo } : {}), // E10: never drop work-order escrow
    ...(m.trader && typeof m.trader === 'object' ? { trader: m.trader } : {}), // E12b: keep trader saturation (no price reset)
    ...((m as { fr?: unknown }).fr ? { fr: (m as { fr?: unknown }).fr } : {}), // E11: never drop freight escrow / goods
    ...((m as { needs?: unknown }).needs ? { needs: (m as { needs?: unknown }).needs } : {}), // ==== LEAD ==== G-4 village wish progress
    ...((m as { capital?: unknown }).capital ? { capital: (m as { capital?: unknown }).capital } : {}), // ==== LEAD ==== starting capital granted once
    ...((m as { goal?: unknown }).goal ? { goal: (m as { goal?: unknown }).goal } : {}), // ==== LEAD ==== S-7480564 family goal survives a rebuild
    ...((m as { courier?: unknown }).courier ? { courier: (m as { courier?: unknown }).courier } : {}), // ==== LEAD ==== G-8b courier ladder survives a rebuild
    ...((m as { grads?: unknown }).grads ? { grads: (m as { grads?: unknown }).grads } : {}), // ==== LEAD ==== G-7b mentor graduates survive a rebuild
    ...((m as { cj?: unknown }).cj ? { cj: (m as { cj?: unknown }).cj } : {}), // ==== LEAD ==== CRAFT-2 §6.2 crafting journal survives a rebuild
    ...((m as { brand?: unknown }).brand ? { brand: (m as { brand?: unknown }).brand } : {}), // ==== LEAD ==== G-9b family brand survives a rebuild
  };
  (state as { market: MarketState }).market = out;
  return out;
}

export interface MarketEnv {
  events: GameEvent[];
  /** Bag stacks a member may hold (level, skills, gear). */
  bagCap?: (id: string) => number;
}

type Acct = Pick<GameState, 'inventory' | 'coins' | 'player' | 'labor' | 'vitals'>;

/** Per-member fields live on the state for the active member and in a slice for everyone else. */
export function acct(state: GameState, id: string): Acct | null {
  if (id === state.activeId) return state;
  return (state.slices[id] as unknown as Acct | undefined) ?? null;
}

const dist = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);

function toast(env: MarketEnv, key: string, args?: Record<string, string | number>, pid?: string): void {
  env.events.push(pid ? { type: 'toast', key, args, pid } : { type: 'toast', key, args });
}

/** One unique id per money move: false when it was already applied (retry, reconnect, double tap). */
/** True when this txId was already applied (a repeat of a successful command). Does not record anything. */
export function txSeen(state: GameState, txId: string | undefined): boolean {
  if (!txId) return false;
  const m = ensureMarket(state);
  if (m.seen.includes(txId)) return true;
  const own = txOwn(state, m, txId);
  return !!own?.by && (own.by.ids.includes(txId) || own.p.t <= own.by.low);
}

/** Record a txId. Call it only right before the state changes, after every check passed:
 *  a failed attempt must not burn its id, or a network retry would answer 'dup' as if it had succeeded.
 *  E02: the global ring forgets after SEEN_CAP moves (all members together). A client id is also kept in its member's own
 *  window of SEEN_PER ids; an id leaving that window raises the member's watermark `low` to its client time, and any later id
 *  of that member not newer than the watermark counts as a repeat. So a replay of an old message is refused however many
 *  moves happened since. Cost: a client whose clock jumps back more than its last SEEN_PER moves sees those moves refused
 *  ('dup') until the clock passes the watermark again. */
export function claimTx(state: GameState, txId: string | undefined): boolean {
  if (!txId) return true;
  if (txSeen(state, txId)) return false;
  const m = ensureMarket(state);
  m.seen.push(txId);
  if (m.seen.length > SEEN_CAP) m.seen.splice(0, m.seen.length - SEEN_CAP);
  const own = txOwn(state, m, txId);
  if (own) {
    const by = ((m.seenBy ??= {})[own.p.pid] ??= { ids: [], low: 0 });
    by.ids.push(txId);
    while (by.ids.length > SEEN_PER) by.low = Math.max(by.low, parseTx(by.ids.shift()!)?.t ?? 0);
  }
  return true;
}

// ---------------------------------------------------------------- stock adapter

export interface VillageMarket {
  id: string;
  name: { ru: string; en: string };
  center: { x: number; z: number };
  radius: number;
  /** Live goods the market sells from and buys into. */
  stock: VillageStock;
  cap: number;
  /** Units the village refuses to sell (food reserve, building project). */
  reserve: (key: TradeKey) => number;
}

/**
 * The single place that reads a village's goods. Today it is the village stock; when W1 containers
 * land, only this function changes.
 */
export function villageMarket(state: GameState, villageId: string): VillageMarket | null {
  const v = state.villages.find((x) => x.id === villageId);
  if (!v) return null;
  return {
    id: v.id,
    name: v.name,
    center: v.center,
    radius: v.radius,
    stock: v.stock,
    cap: v.stockCap,
    reserve: (key) => Math.max(0, Math.floor(v.stock[key] ?? 0) - sellableAmount(v, key as StockKey)),
  };
}

export function marketNear(state: GameState, pid: string = state.activeId): VillageMarket | null {
  const a = acct(state, pid);
  if (!a) return null;
  let best: VillageMarket | null = null;
  let bd = Infinity;
  for (const v of state.villages) {
    const d = dist(v.center, a.player.position);
    if (d <= v.radius + MARKET_PAD && d < bd) {
      bd = d;
      best = villageMarket(state, v.id);
    }
  }
  return best;
}

// ---------------------------------------------------------------- prices

/** Mid price of one unit when the village holds `s` units: scarce is dear, plentiful is cheap, producers sell cheap. */
export function midAt(m: VillageMarket, key: TradeKey, s: number): number {
  return priceFor({ ...m.stock, [key]: s }, key) * regionalMul(m.id, key as StockKey);
}

/** Skill and caravan bonuses, capped so the plain market cannot be looped for profit. */
export function marketBonus(state: GameState, extra = 0): number {
  return Math.max(0, Math.min(MAX_MARKET_BONUS, skillEffects(state).price + extra));
}

/** What `n` units cost to buy now: every unit moves the price. */
export function buyQuote(m: VillageMarket, key: TradeKey, n: number, bonus = 0): number {
  let sum = 0;
  const s = m.stock[key];
  for (let i = 0; i < n; i++) sum += midAt(m, key, s - 1 - i);
  // ITEMS E12: never below what a wandering trader pays for the same units on its wish day (E12 soak: a village flooded with
  // wood sold 10 for 8 coins, a trader paid 13 — buy at the counter, sell to the trader, repeat). Floor AFTER the discount.
  const id = STOCK_ITEM[key];
  const back = Math.max(traderPay(id, n, n), resalePayAt({ id, g: 0 }, 0) * n); // I7a: a bought hammer becomes a Standard instance
  return Math.max(1, Math.ceil(sum * (1 + SPREAD) * (1 - bonus)), back + 1);
}

/** What the village pays for `n` units now. */
export function sellQuote(m: VillageMarket, key: TradeKey, n: number, bonus = 0): number {
  let sum = 0;
  const s = m.stock[key];
  for (let i = 0; i < n; i++) sum += midAt(m, key, s + i);
  return Math.floor(sum * (1 - SPREAD) * (1 + bonus));
}

/** When and where a quote is made (the harvest calendar is per map). */
export interface QuoteAt {
  nowMs: number;
  mapId: 'moontrail' | 'florida';
}
export const quoteAt = (state: GameState, nowMs = Date.now()): QuoteAt => ({ nowMs, mapId: state.mapId === 'florida' ? 'florida' : 'moontrail' });

/**
 * W2-07 s5: the harvest festival (G192, food / fiber: buy ×0.9, sell ×1.08) works as a free trader bonus that does NOT stack
 * with the trader skill: a trade gets the better of the two. Both stay under MAX_MARKET_BONUS (< SPREAD), so the old proof
 * holds in harvest too: no buy→sell order, in any partition, at any skill, before or after a respec, earns a coin.
 * Before, the multipliers were applied on top of the skill bonus: in harvest a trader of rank 1+ bought food and sold it
 * straight back for more (+3 … +17 coins a cycle in play, #1054 found it on a grid). For a member without the skill the
 * festival prices are as before (±1 coin of rounding); a skilled trader gets their normal prices, never less.
 */
export function festivalBonus(side: 'buy' | 'sell', key: TradeKey, at: QuoteAt): number {
  const mul = seasonalQuoteMulAt(at.nowMs, at.mapId, key, side);
  return side === 'buy' ? Math.max(0, 1 - mul) : Math.max(0, mul - 1);
}

/** What `n` units cost at the counter now, the harvest festival included (better of skill and festival). */
export function buyNow(m: VillageMarket, key: TradeKey, n: number, bonus: number, at: QuoteAt): number {
  return buyQuote(m, key, n, Math.max(bonus, festivalBonus('buy', key, at)));
}

/** What the village pays for `n` units now, the harvest festival included (better of skill and festival). */
export function sellNow(m: VillageMarket, key: TradeKey, n: number, bonus: number, at: QuoteAt): number {
  return sellQuote(m, key, n, Math.max(bonus, festivalBonus('sell', key, at)));
}

export interface QuoteRow {
  key: TradeKey;
  item: ItemId;
  stock: number;
  buy: number;
  sell: number;
  /** Mid price against the long-run base: >0 dear, <0 cheap. */
  trend: number;
  buyable: number;
}

export function marketRows(state: GameState, villageId: string, nowMs = Date.now()): QuoteRow[] {
  const m = villageMarket(state, villageId);
  if (!m) return [];
  const b = marketBonus(state);
  const mapId = state.mapId === 'florida' ? 'florida' : 'moontrail';
  return TRADE_KEYS.map((key) => {
    const stock = Math.floor(m.stock[key]);
    const base = priceFor({ ...m.stock, [key]: 40 }, key) * regionalMul(m.id, key as StockKey);
    const mid = midAt(m, key, m.stock[key]);
    // G192: harvest festival soft-adjusts food/fiber board prices
    const buy = buyNow(m, key, 1, b, { nowMs, mapId }); // W2-07 s5: the harvest loop stays closed
    const sell = sellNow(m, key, 1, b, { nowMs, mapId });
    return {
      key,
      item: STOCK_ITEM[key],
      stock,
      buy,
      sell,
      trend: base > 0 ? Math.round((mid / base - 1) * 100) / 100 : 0,
      buyable: Math.max(0, stock - m.reserve(key)),
    };
  });
}

// ---------------------------------------------------------------- village market trade

export interface TradeIo {
  /** Put units into the member's bag. */
  give: (key: TradeKey, n: number) => void;
  /** Take units from the member's bag (or cart). False when there are not enough. */
  take: (key: TradeKey, n: number) => boolean;
}

/** ITEMS E0/I2: a village pays only from coins it actually holds (closed economy: nothing is minted by a sale or a delivery). */
export const villageCanPay = (m: Pick<VillageMarket, 'stock'>, coins: number): boolean => m.stock.coins >= coins;

export type TradeResult = 'ok' | 'far' | 'dup' | 'bad' | 'need' | 'stock' | 'full';

export function villageTrade(
  state: GameState,
  env: MarketEnv,
  cmd: { villageId: string; side: 'buy' | 'sell'; key: string; amount: number; txId?: string; upTo?: unknown },
  io: TradeIo,
  caravan = 0,
): TradeResult {
  const m = villageMarket(state, cmd.villageId);
  const key = cmd.key as TradeKey;
  let n = Math.floor(cmd.amount);
  if (!m || !(TRADE_KEYS as readonly string[]).includes(key) || !(n >= 1) || n > 200) return 'bad';
  if (dist(m.center, state.player.position) > m.radius + MARKET_PAD) {
    toast(env, 'toast.market_far', undefined, state.activeId);
    return 'far';
  }
  if (txSeen(state, cmd.txId)) return 'dup';
  const mapId = state.mapId === 'florida' ? 'florida' : 'moontrail';
  const nowMs = Date.now();
  if (cmd.side === 'buy') {
    const avail = Math.max(0, Math.floor(m.stock[key]) - m.reserve(key));
    if (avail < n) {
      toast(env, 'toast.market_stock', undefined, state.activeId);
      return 'stock';
    }
    const cost = buyNow(m, key, n, marketBonus(state), { nowMs, mapId }); // G192 harvest + W2-07 s5 closed loop
    if (state.coins < cost) {
      toast(env, 'toast.need', undefined, state.activeId);
      return 'need';
    }
    claimTx(state, cmd.txId);
    state.coins -= cost;
    m.stock[key] -= n;
    m.stock.coins += cost;
    io.give(key, n);
    bumpRelation(state, m.id, 1);
    toast(env, 'toast.market_bought', { n, coins: cost, item: STOCK_ITEM[key] }, state.activeId);
    return 'ok';
  }
  const room = Math.floor(m.cap - m.stock[key]);
  if (room < 1) {
    toast(env, 'toast.market_full', undefined, state.activeId);
    return 'full';
  }
  n = Math.min(n, room);
  const asked = n;
  const bonus = marketBonus(state, caravan);
  const at: QuoteAt = { nowMs, mapId };
  // W2-07: «up to» — the market window asks for as many of the batch as the treasury can pay (never more coins, never a debt)
  if (cmd.upTo === true) n = Math.max(1, sellFit(m, key, n, bonus, at));
  // ITEMS E0/I2: the village pays from its own treasury. Quote and check BEFORE taking goods or claiming the tx: a village that
  // cannot pay changes nothing (no goods, coins, relations or tx), and the same txId can be retried after it earns money.
  const gain = sellNow(m, key, n, bonus, at);
  if (!villageCanPay(m, gain)) {
    toast(env, 'toast.market_no_coins', { coins: Math.floor(m.stock.coins) }, state.activeId);
    return 'need';
  }
  if (!io.take(key, n)) {
    toast(env, 'toast.need', undefined, state.activeId);
    return 'need';
  }
  claimTx(state, cmd.txId);
  m.stock[key] += n;
  m.stock.coins -= gain;
  state.coins += gain;
  bumpRelation(state, m.id, 2);
  if (n < asked) toast(env, 'toast.market_sold_part', { n, of: asked, coins: gain, item: STOCK_ITEM[key] }, state.activeId);
  else toast(env, 'toast.market_sold', { n, coins: gain, item: STOCK_ITEM[key] }, state.activeId);
  return 'ok';
}

/**
 * W2-07: how many of `n` units this village can pay for now (0 = not even one). The quote grows with every unit, so the
 * largest k whose price fits the treasury; with `at`, the harvest quote as the sale applies it (sellNow).
 */
export function sellFit(m: VillageMarket, key: TradeKey, n: number, bonus = 0, at?: QuoteAt): number {
  const pay = (k: number) => (at ? sellNow(m, key, k, bonus, at) : sellQuote(m, key, k, bonus));
  for (let k = Math.min(n, Math.floor(m.cap - m.stock[key])); k >= 1; k--) if (villageCanPay(m, pay(k))) return k;
  return 0;
}

function bumpRelation(state: GameState, villageId: string, n: number): void {
  const v = state.villages.find((x) => x.id === villageId);
  if (v) v.relations.player = Math.min(100, (v.relations.player ?? 0) + n);
}

// ---------------------------------------------------------------- trade packs

export function hasCartNear(state: GameState, pid: string): boolean {
  const c = state.cart;
  const a = acct(state, pid);
  return !!c && !!a && !!c.hitchedHorseId && dist(c, a.player.position) <= CART_REACH;
}

/** Walking speed factor of a pack carrier: heavy on foot, a horse or a hitched cart takes the load. */
export function packSpeedMul(state: GameState, pid: string = state.activeId): number {
  if (!state.market?.packs?.[pid]) return 1;
  const a = acct(state, pid);
  if (a?.player.mounted) return PACK_SPEED_MOUNTED;
  if (hasCartNear(state, pid)) return PACK_SPEED_CART;
  return PACK_SPEED_FOOT;
}

export function routeFactor(a: VillageMarket, b: VillageMarket): number {
  return 1 + Math.min(PACK_DIST_CAP, dist(a.center, b.center)) / PACK_DIST_DIV;
}

/** What a full pack of `key` would pay at `to` when brought from `from` (before bonuses). */
export function packPayout(from: VillageMarket, to: VillageMarket, key: TradeKey, qty = PACK_UNITS): number {
  let sum = 0;
  const s = to.stock[key];
  for (let i = 0; i < qty; i++) sum += midAt(to, key, s + i);
  return Math.floor(sum * routeFactor(from, to));
}

export interface PackRoute {
  from: string;
  to: string;
  key: TradeKey;
  cost: number;
  payout: number;
  profit: number;
  dist: number;
  /** The destination village holds enough coins to pay this payout right now. */
  funded: boolean;
}

/** Routes sorted by profit: the hint "which pack is worth hauling now". Pure and deterministic. */
export function packRoutes(state: GameState, fromId?: string, limit = 5): PackRoute[] {
  const out: PackRoute[] = [];
  const ids = state.villages.map((v) => v.id);
  for (const f of fromId ? [fromId] : ids) {
    const mf = villageMarket(state, f);
    if (!mf) continue;
    for (const t of ids) {
      if (t === f) continue;
      const mt = villageMarket(state, t);
      if (!mt || dist(mf.center, mt.center) < PACK_MIN_DIST) continue;
      for (const key of TRADE_KEYS) {
        if (mf.stock[key] - mf.reserve(key) < PACK_UNITS) continue;
        if (mt.stock[key] + PACK_UNITS > mt.cap) continue;
        const cost = buyQuote(mf, key, PACK_UNITS);
        const payout = packPayout(mf, mt, key);
        out.push({ from: f, to: t, key, cost, payout, profit: payout - cost, dist: Math.round(dist(mf.center, mt.center)), funded: villageCanPay(mt, payout) });
      }
    }
  }
  out.sort((a, b) => Number(b.funded) - Number(a.funded) || b.profit - a.profit || (a.from + a.to + a.key < b.from + b.to + b.key ? -1 : 1));
  return out.slice(0, limit);
}

function nextId(state: GameState, prefix: string): string {
  const m = ensureMarket(state);
  m.seq += 1;
  return `${prefix}${m.seq}`;
}

/** G141: at least one other village can pay the pack payout for this good right now. */
export function packHasFundedDest(state: GameState, fromId: string, key: TradeKey): boolean {
  return packRoutes(state, fromId, 32).some((r) => r.key === key && r.funded);
}

/** G143: best funded destination for a good from `fromId`, or null. */
export function packBestFundedDest(state: GameState, fromId: string, key: TradeKey): string | null {
  const r = packRoutes(state, fromId, 32).find((row) => row.key === key && row.funded);
  return r?.to ?? null;
}

export function packBuy(state: GameState, env: MarketEnv, cmd: { villageId: string; key: string; to?: string; txId?: string }): TradeResult {
  const pid = state.activeId;
  const m = villageMarket(state, cmd.villageId);
  const key = cmd.key as TradeKey;
  if (!m || !(TRADE_KEYS as readonly string[]).includes(key)) return 'bad';
  if (dist(m.center, state.player.position) > m.radius + MARKET_PAD) {
    toast(env, 'toast.market_far', undefined, pid);
    return 'far';
  }
  const mk = ensureMarket(state);
  if (mk.packs[pid]) {
    toast(env, 'toast.pack_already', undefined, pid);
    return 'bad';
  }
  if (txSeen(state, cmd.txId)) return 'dup';
  if (state.labor.points < PACK_LP) {
    toast(env, 'toast.labor_low', undefined, pid);
    return 'need';
  }
  if (m.stock[key] - m.reserve(key) < PACK_UNITS) {
    toast(env, 'toast.market_stock', undefined, pid);
    return 'stock';
  }
  // G143: UI passes `to` to lock Deliver; legacy callers stay unbound but still need some funded dest (G141).
  const wantTo = typeof cmd.to === 'string' && cmd.to ? cmd.to : null;
  if (wantTo) {
    const destM = villageMarket(state, wantTo);
    if (!destM || wantTo === m.id || dist(m.center, destM.center) < PACK_MIN_DIST) {
      toast(env, 'toast.pack_same', undefined, pid);
      return 'bad';
    }
    if (destM.stock[key] + PACK_UNITS > destM.cap) {
      toast(env, 'toast.market_full', undefined, pid);
      return 'full';
    }
    if (!villageCanPay(destM, packPayout(m, destM, key))) {
      toast(env, 'toast.pack_no_dest_coins', undefined, pid);
      return 'need';
    }
  } else if (!packHasFundedDest(state, m.id, key)) {
    toast(env, 'toast.pack_no_dest_coins', undefined, pid);
    return 'need';
  }
  const cost = buyQuote(m, key, PACK_UNITS, marketBonus(state));
  if (state.coins < cost) {
    toast(env, 'toast.need', undefined, pid);
    return 'need';
  }
  claimTx(state, cmd.txId);
  state.coins -= cost;
  state.labor.points -= PACK_LP;
  m.stock[key] -= PACK_UNITS;
  m.stock.coins += cost;
  mk.packs[pid] = {
    uid: nextId(state, 'K'),
    key,
    qty: PACK_UNITS,
    from: m.id,
    ...(wantTo ? { to: wantTo } : {}),
    paid: cost,
    t0: state.simTime,
  };
  toast(env, 'toast.pack_loaded', { n: PACK_UNITS, coins: cost, item: STOCK_ITEM[key] }, pid);
  return 'ok';
}

export function packDeliver(state: GameState, env: MarketEnv, cmd: { txId?: string } = {}): TradeResult {
  const pid = state.activeId;
  const mk = ensureMarket(state);
  const pack = mk.packs[pid];
  if (!pack) {
    toast(env, 'toast.pack_none', undefined, pid);
    return 'bad';
  }
  const to = marketNear(state, pid);
  const from = villageMarket(state, pack.from);
  if (!to) {
    toast(env, 'toast.market_far', undefined, pid);
    return 'far';
  }
  if (!from || to.id === from.id || dist(from.center, to.center) < PACK_MIN_DIST) {
    toast(env, 'toast.pack_same', undefined, pid);
    return 'bad';
  }
  // G143: a pack bought for a chosen village may only be delivered there
  if (pack.to && to.id !== pack.to) {
    toast(env, 'toast.pack_wrong_dest', undefined, pid);
    return 'bad';
  }
  if (to.stock[pack.key] + pack.qty > to.cap) {
    toast(env, 'toast.market_full', undefined, pid);
    return 'full';
  }
  if (txSeen(state, cmd.txId)) return 'dup';
  const bonus = Math.min(0.5, skillEffects(state).price + (hasCartNear(state, pid) ? CARAVAN_BONUS : 0));
  const pay = Math.floor(packPayout(from, to, pack.key, pack.qty) * (1 + bonus));
  // ITEMS E0/I2: funded delivery — the pack stays with the player and nothing changes until the village can pay in full.
  if (!villageCanPay(to, pay)) {
    toast(env, 'toast.market_no_coins', { coins: Math.floor(to.stock.coins) }, pid);
    return 'need';
  }
  claimTx(state, cmd.txId);
  delete mk.packs[pid];
  to.stock[pack.key] += pack.qty;
  to.stock.coins -= pay;
  state.coins += pay;
  bumpRelation(state, to.id, 3);
  courierDelivered(state, env, pid, pack.from, to.id, pack.qty, hasCartNear(state, pid)); // ==== LEAD ==== G-8b
  toast(env, 'toast.pack_delivered', { coins: pay, profit: pay - pack.paid }, pid);
  return 'ok';
}

/**
 * Owner UX (G138): abandon a haul. Goods go back to the source village; the player is refunded only what that
 * village still holds from the purchase (no coin mint if the village already spent them).
 */
export function packCancel(state: GameState, env: MarketEnv, cmd: { txId?: string } = {}): TradeResult {
  const pid = state.activeId;
  const mk = ensureMarket(state);
  const pack = mk.packs[pid];
  if (!pack) {
    toast(env, 'toast.pack_none', undefined, pid);
    return 'bad';
  }
  if (txSeen(state, cmd.txId)) return 'dup';
  const from = villageMarket(state, pack.from);
  claimTx(state, cmd.txId);
  delete mk.packs[pid];
  let refund = 0;
  if (from) {
    from.stock[pack.key] = (from.stock[pack.key] ?? 0) + pack.qty;
    refund = Math.min(pack.paid, Math.max(0, Math.floor(from.stock.coins)));
    from.stock.coins -= refund;
    state.coins += refund;
  }
  toast(env, 'toast.pack_cancelled', { coins: refund, item: STOCK_ITEM[pack.key as TradeKey], n: pack.qty }, pid);
  return 'ok';
}

/** Hardcore only: take a pack from an adult standing next to you. Family worlds never allow it. */
export function packSteal(state: GameState, env: MarketEnv, cmd: { from: string; txId?: string }): TradeResult {
  const pid = state.activeId;
  if (state.familyMode) {
    toast(env, 'toast.pack_steal_family', undefined, pid);
    return 'bad';
  }
  const mk = ensureMarket(state);
  const victim = state.players[cmd.from];
  const v = acct(state, cmd.from);
  const me = acct(state, pid);
  if (!victim || !victim.online || !v || !me || cmd.from === pid) return 'bad';
  if (victim.profile !== 'adult' || state.players[pid]?.profile !== 'adult') return 'bad';
  const pack = mk.packs[cmd.from];
  if (!pack || mk.packs[pid]) {
    toast(env, 'toast.pack_none', undefined, pid);
    return 'bad';
  }
  if (dist(v.player.position, me.player.position) > STEAL_R) {
    toast(env, 'toast.pack_far', undefined, pid);
    return 'far';
  }
  if (!claimTx(state, cmd.txId)) return 'dup';
  delete mk.packs[cmd.from];
  mk.packs[pid] = pack;
  toast(env, 'toast.pack_stolen', undefined, pid);
  toast(env, 'toast.pack_lost', undefined, cmd.from);
  return 'ok';
}

// ---------------------------------------------------------------- player exchange

function cleanOffer(raw: { items?: Record<string, number>; coins?: number; uids?: unknown; graded?: unknown }): Offer {
  const items: Record<string, number> = {};
  let kinds = 0;
  for (const [id, q] of Object.entries(raw.items ?? {})) {
    const n = Math.floor(Number(q));
    if (!(n > 0) || !(id in ITEMS) || kinds >= EXCHANGE_MAX_KINDS) continue;
    items[id] = Math.min(n, 9999);
    kinds++;
  }
  const out: Offer = { coins: Math.max(0, Math.min(1_000_000, Math.floor(Number(raw.coins) || 0))), items };
  if (Array.isArray(raw.uids)) {
    const uids = [...new Set(raw.uids.filter((u): u is string => typeof u === 'string'))].slice(0, EXCHANGE_MAX_KINDS);
    if (uids.length) out.uids = uids;
  }
  if (Array.isArray(raw.graded)) {
    // I9c: one entry per (item, grade), summed; junk dropped
    const m = new Map<string, { id: string; g: number; qty: number }>();
    for (const e of raw.graded as Array<{ id?: unknown; g?: unknown; qty?: unknown }>) {
      const id = typeof e?.id === 'string' ? e.id : '';
      const n = Math.floor(Number(e?.qty));
      if (!(id in ITEMS) || !isGrade(e?.g) || !(n > 0)) continue;
      const k = `${id}#${e.g}`;
      const cur = m.get(k);
      if (cur) cur.qty = Math.min(9999, cur.qty + n);
      else if (m.size < EXCHANGE_MAX_KINDS) m.set(k, { id, g: e.g, qty: Math.min(9999, n) });
    }
    if (m.size) out.graded = [...m.values()];
  }
  return out;
}

export function exchangeOf(state: GameState, pid: string): Exchange | null {
  const t = state.market?.trades;
  if (!t) return null;
  for (const x of Object.values(t)) if (x.a === pid || x.b === pid) return x;
  return null;
}

export function partnerOf(x: Exchange, pid: string): string {
  return x.a === pid ? x.b : x.a;
}

/** Who can be asked for an exchange: online members within reach. */
export function exchangeCandidates(state: GameState, pid: string = state.activeId): string[] {
  const me = acct(state, pid);
  if (!me) return [];
  return Object.values(state.players)
    .filter((p) => p.id !== pid && p.online && !exchangeOf(state, p.id))
    .filter((p) => {
      const a = acct(state, p.id);
      return !!a && dist(a.player.position, me.player.position) <= EXCHANGE_R;
    })
    .map((p) => p.id);
}

export function exchangeOpen(state: GameState, env: MarketEnv, cmd: { with: string; txId?: string }): boolean {
  const pid = state.activeId;
  const other = state.players[cmd.with];
  if (!other || !other.online || cmd.with === pid) return false;
  const mk = ensureMarket(state);
  if (exchangeOf(state, pid) || exchangeOf(state, cmd.with)) {
    toast(env, 'toast.exch_busy', undefined, pid);
    return false;
  }
  if (!exchangeCandidates(state, pid).includes(cmd.with)) {
    toast(env, 'toast.exch_far', undefined, pid);
    return false;
  }
  if (!claimTx(state, cmd.txId)) return false;
  const id = nextId(state, 'X');
  mk.trades[id] = {
    id,
    a: pid,
    b: cmd.with,
    offer: { [pid]: { coins: 0, items: {} }, [cmd.with]: { coins: 0, items: {} } },
    ok: { [pid]: false, [cmd.with]: false },
    rev: 0,
    t: state.simTime,
  };
  toast(env, 'toast.exch_opened', undefined, pid);
  toast(env, 'toast.exch_invited', undefined, cmd.with);
  return true;
}

function holds(a: Acct, o: Offer): boolean {
  if (a.coins < o.coins) return false;
  for (const [id, q] of Object.entries(o.items)) if (itemQty(a.inventory, id as ItemId) < q) return false;
  for (const u of o.uids ?? []) if (!findUid(a.inventory, u)) return false;
  for (const e of o.graded ?? []) if (gradedTotal(a.inventory, e.id, e.g) < e.qty) return false;
  return true;
}
/** New bag rows a graded offer would open for the receiver (an existing stack of the same grade takes it in). */
const gradedNewRows = (inv: readonly InvStack[], gs: Offer['graded']) => (gs ?? []).filter((e) => gradedTotal(inv, e.id, e.g) === 0).length;

export function exchangeOffer(state: GameState, env: MarketEnv, cmd: { id: string; items?: Record<string, number>; coins?: number; uids?: string[]; graded?: unknown }): boolean {
  const pid = state.activeId;
  const x = state.market?.trades?.[cmd.id];
  if (!x || (x.a !== pid && x.b !== pid)) return false;
  const me = acct(state, pid);
  if (!me) return false;
  const o = cleanOffer(cmd);
  if (!holds(me, o)) {
    toast(env, 'toast.need', undefined, pid);
    return false;
  }
  if (o.uids) o.view = o.uids.map((u) => { const r = findUid(me.inventory, u)!; return { uid: u, id: r.id, g: r.g, dur: r.dur, by: r.by }; });
  x.offer[pid] = o;
  x.ok[x.a] = false;
  x.ok[x.b] = false;
  x.rev += 1;
  x.t = state.simTime;
  return true;
}

function closeExchange(state: GameState, id: string): void {
  const mk = ensureMarket(state);
  delete mk.trades[id];
  claimTx(state, `x:${id}`);
}

/** Both confirmed the very same revision: swap everything in one step, or change nothing. */
export function exchangeConfirm(state: GameState, env: MarketEnv, cmd: { id: string; rev: number }): boolean {
  const pid = state.activeId;
  const x = state.market?.trades?.[cmd.id];
  if (!x || (x.a !== pid && x.b !== pid)) return false;
  if (cmd.rev !== x.rev) {
    toast(env, 'toast.exch_changed', undefined, pid);
    return false;
  }
  x.ok[pid] = true;
  if (!(x.ok[x.a] && x.ok[x.b])) return true;
  const A = acct(state, x.a);
  const B = acct(state, x.b);
  const oa = x.offer[x.a]!;
  const ob = x.offer[x.b]!;
  const fail = (key: string): boolean => {
    toast(env, key, undefined, x.a);
    toast(env, key, undefined, x.b);
    closeExchange(state, x.id);
    return false;
  };
  if (!A || !B || !state.players[x.a]?.online || !state.players[x.b]?.online) return fail('toast.exch_failed');
  if (!holds(A, oa) || !holds(B, ob)) return fail('toast.exch_failed');
  const capA = env.bagCap?.(x.a) ?? Infinity;
  const capB = env.bagCap?.(x.b) ?? Infinity;
  const ua = oa.uids ?? [];
  const ub = ob.uids ?? [];
  if (
    rowsAfter(A.inventory, Object.keys(ob.items), oa.items, ub.length + gradedNewRows(A.inventory, ob.graded), ua) > capA ||
    rowsAfter(B.inventory, Object.keys(oa.items), ob.items, ua.length + gradedNewRows(B.inventory, oa.graded), ub) > capB
  )
    return fail('toast.bag_full');
  for (const [id, q] of Object.entries(oa.items)) {
    takeItem(A.inventory, id as ItemId, q);
    addItem(B.inventory, id as ItemId, q);
  }
  for (const [id, q] of Object.entries(ob.items)) {
    takeItem(B.inventory, id as ItemId, q);
    addItem(A.inventory, id as ItemId, q);
  }
  // I9c: graded stacks keep their grade
  for (const e of oa.graded ?? []) {
    takeGradedStack(A.inventory, e.id, e.g, e.qty);
    addGradedStack(B.inventory, e.id, e.g as 0, e.qty);
  }
  for (const e of ob.graded ?? []) {
    takeGradedStack(B.inventory, e.id, e.g, e.qty);
    addGradedStack(A.inventory, e.id, e.g as 0, e.qty);
  }
  // Unique items move whole: uid, grade, durability and maker are kept; an active-tool flag is cleared.
  const movedA = ua.map((u) => takeUid(A.inventory, u)!);
  const movedB = ub.map((u) => takeUid(B.inventory, u)!);
  for (const r of movedA) {
    delete r.eq;
    putUnique(B.inventory, r);
  }
  for (const r of movedB) {
    delete r.eq;
    putUnique(A.inventory, r);
  }
  A.coins += ob.coins - oa.coins;
  B.coins += oa.coins - ob.coins;
  // ==== ITEMS ==== I-D11 one-sided exchange = item gift, logged for the family gift list
  logItemGift(state, x.a, x.b, oa, ob, movedA.map((r) => r.id));
  logItemGift(state, x.b, x.a, ob, oa, movedB.map((r) => r.id));
  closeExchange(state, x.id);
  toast(env, 'toast.exch_done', undefined, x.a);
  toast(env, 'toast.exch_done', undefined, x.b);
  return true;
}

export function exchangeCancel(state: GameState, env: MarketEnv, cmd: { id: string }): boolean {
  const pid = state.activeId;
  const x = state.market?.trades?.[cmd.id];
  if (!x || (x.a !== pid && x.b !== pid)) return false;
  closeExchange(state, x.id);
  toast(env, 'toast.exch_cancelled', undefined, partnerOf(x, pid));
  return true;
}

/** World tick: an exchange dies when a side leaves, walks off or sits idle. Nothing moves when it dies. */
export function tickMarket(state: GameState, env: MarketEnv): void {
  const mk = state.market;
  if (!mk) return;
  tickBook(state, { events: env.events }); // E05: expired exchange orders refund
  tickJobs(state, { events: env.events }); // E08: production sites work
  tickContracts(state, { events: env.events }); // E10: expired work orders refund
  tickFreight(state, { events: env.events }); // E11: expired freight offers / late carries settle
  tickShops(state, { events: env.events }); // ==== LEAD ==== G-3: walk-in villagers buy from open stalls (also offline)
  for (const x of Object.values(mk.trades)) {
    const A = acct(state, x.a);
    const B = acct(state, x.b);
    const gone = !A || !B || !state.players[x.a]?.online || !state.players[x.b]?.online;
    const far = !gone && dist(A!.player.position, B!.player.position) > EXCHANGE_KEEP_R;
    const idle = state.simTime - x.t > EXCHANGE_IDLE_SEC;
    if (gone || far || idle) {
      closeExchange(state, x.id);
      for (const id of [x.a, x.b]) if (state.players[id]?.online) toast(env, 'toast.exch_cancelled', undefined, id);
    }
  }
}

// ---------------------------------------------------------------- family wallet and store

export type FamilyAct = 'put' | 'take';

/**
 * The one rights hook for the shared family store: W1 (rights and containers) replaces this function.
 * Today: only Family worlds have a store; everybody may put in, only adults may take out.
 */
export function canUseFamilyStore(state: GameState, pid: string, act: FamilyAct): boolean {
  if (!state.familyMode) return false;
  if (!state.players[pid]) return false;
  // W1: the family store is an ownerless family-access container; the rights matrix decides.
  return can(state, pid, act === 'put' ? 'store_put' : 'store_take', { access: 'family' });
}

export function familyMove(
  state: GameState,
  env: MarketEnv,
  act: FamilyAct,
  cmd: { coins?: number; item?: string; qty?: number; txId?: string; uid?: string; g?: number },
): boolean {
  const pid = state.activeId;
  if (!canUseFamilyStore(state, pid, act)) {
    toast(env, 'toast.family_denied', undefined, pid);
    return false;
  }
  const fam = ensureMarket(state).family;
  if (cmd.g !== undefined) {
    // I9b: a graded stack (crops) moves with its grade; it never becomes plain in the store or back in the bag
    const g = cmd.g;
    const item = String(cmd.item ?? '');
    const qty = Math.floor(Number(cmd.qty) || 0);
    if (!isGrade(g) || !(item in ITEMS) || !(qty > 0) || txSeen(state, cmd.txId)) return false;
    const store = fam.graded ?? [];
    const from = act === 'put' ? state.inventory : store;
    const to = act === 'put' ? store : state.inventory;
    if (gradedTotal(from, item, g) < qty) return fail(env, pid);
    if (act === 'take' && !gradedTotal(state.inventory, item, g) && state.inventory.length >= (env.bagCap?.(pid) ?? Infinity)) {
      toast(env, 'toast.bag_full', undefined, pid);
      return false;
    }
    claimTx(state, cmd.txId);
    takeGradedStack(from, item, g, qty);
    addGradedStack(to, item, g, qty);
    if (store.length) fam.graded = store;
    else delete fam.graded;
    toast(env, 'toast.family_ok', undefined, pid);
    return true;
  }
  if (typeof cmd.uid === 'string') {
    // T-18: one unique item, moved whole. Idempotent by txId; never duplicated.
    if (txSeen(state, cmd.txId)) return false;
    const uniq = (fam.uniq ??= []);
    if (act === 'put') {
      if (!findUid(state.inventory, cmd.uid) || uniq.some((r) => r.uid === cmd.uid)) return fail(env, pid);
      claimTx(state, cmd.txId);
      const r = takeUid(state.inventory, cmd.uid)!;
      delete r.eq;
      uniq.push(r);
    } else {
      const cap = env.bagCap?.(pid) ?? Infinity;
      if (!uniq.some((r) => r.uid === cmd.uid) || findUid(state.inventory, cmd.uid)) return fail(env, pid);
      if (state.inventory.length >= cap) {
        toast(env, 'toast.bag_full', undefined, pid);
        return false;
      }
      claimTx(state, cmd.txId);
      putUnique(state.inventory, takeUid(uniq, cmd.uid)!);
    }
    toast(env, 'toast.family_ok', undefined, pid);
    return true;
  }
  const coins = Math.max(0, Math.floor(Number(cmd.coins) || 0));
  const qty = Math.max(0, Math.floor(Number(cmd.qty) || 0));
  const item = cmd.item as ItemId | undefined;
  if (!coins && !(item && qty && item in ITEMS)) return false;
  if (txSeen(state, cmd.txId)) return false;
  if (act === 'put') {
    if (state.coins < coins) return fail(env, pid);
    if (item && qty && itemQty(state.inventory, item) < qty) return fail(env, pid);
    claimTx(state, cmd.txId);
    state.coins -= coins;
    fam.coins += coins;
    if (item && qty) {
      takeItem(state.inventory, item, qty);
      fam.items[item] = (fam.items[item] ?? 0) + qty;
    }
  } else {
    if (fam.coins < coins) return fail(env, pid);
    if (item && qty && (fam.items[item] ?? 0) < qty) return fail(env, pid);
    claimTx(state, cmd.txId);
    fam.coins -= coins;
    state.coins += coins;
    if (item && qty) {
      fam.items[item] = (fam.items[item] ?? 0) - qty;
      if (fam.items[item]! <= 0) delete fam.items[item];
      addItem(state.inventory, item, qty);
    }
  }
  toast(env, 'toast.family_ok', undefined, pid);
  return true;
}

function fail(env: MarketEnv, pid: string): false {
  toast(env, 'toast.need', undefined, pid);
  return false;
}

// ---------------------------------------------------------------- parcels to a village chest

export function parcelSend(
  state: GameState,
  env: MarketEnv,
  cmd: { villageId: string; to: string; item: string; qty: number; txId?: string; uid?: string; g?: number },
): boolean {
  const pid = state.activeId;
  const m = villageMarket(state, cmd.villageId);
  const graded = cmd.g !== undefined && cmd.uid === undefined; // I9b: a graded stack travels whole in parcel.row
  if (graded && !isGrade(cmd.g)) return false;
  const urow = typeof cmd.uid === 'string' ? findUid(state.inventory, cmd.uid) : undefined;
  if (typeof cmd.uid === 'string' && !urow) return fail(env, pid);
  const qty = urow ? 1 : Math.floor(cmd.qty);
  const item = (urow ? urow.id : cmd.item) as ItemId;
  if (!m || !state.players[cmd.to] || !(qty >= 1) || !(item in ITEMS)) return false;
  if (dist(m.center, state.player.position) > m.radius + MARKET_PAD) {
    toast(env, 'toast.market_far', undefined, pid);
    return false;
  }
  const mk = ensureMarket(state);
  if (mk.parcels.filter((p) => p.village === m.id).length >= PARCELS_PER_VILLAGE) {
    toast(env, 'toast.parcel_full', undefined, pid);
    return false;
  }
  if (txSeen(state, cmd.txId)) return false;
  const have = graded ? gradedTotal(state.inventory, item, cmd.g!) : itemQty(state.inventory, item);
  if (state.coins < POSTAGE || (!urow && have < qty)) return fail(env, pid);
  claimTx(state, cmd.txId);
  state.coins -= POSTAGE;
  m.stock.coins += POSTAGE; // I2: postage pays the village post, it does not vanish (coins are conserved)
  const parcel: Parcel = { id: nextId(state, 'P'), village: m.id, from: pid, to: cmd.to, item, qty, t: state.simTime };
  if (urow) {
    const r = takeUid(state.inventory, urow.uid!)!;
    delete r.eq;
    parcel.row = r;
  } else if (graded) {
    takeGradedStack(state.inventory, item, cmd.g!, qty);
    parcel.row = { id: item, qty, g: cmd.g as 0 };
  } else takeItem(state.inventory, item, qty);
  mk.parcels.push(parcel);
  toast(env, 'toast.parcel_sent', undefined, pid);
  if (cmd.to !== pid && state.players[cmd.to]?.online) toast(env, 'toast.parcel_waiting', undefined, cmd.to);
  return true;
}

export function parcelClaim(state: GameState, env: MarketEnv, cmd: { id: string; txId?: string }): boolean {
  const pid = state.activeId;
  const mk = ensureMarket(state);
  const i = mk.parcels.findIndex((p) => p.id === cmd.id);
  const p = mk.parcels[i];
  if (!p || p.to !== pid) return false;
  const m = villageMarket(state, p.village);
  if (!m || dist(m.center, state.player.position) > m.radius + MARKET_PAD) {
    toast(env, 'toast.market_far', undefined, pid);
    return false;
  }
  const cap = env.bagCap?.(pid) ?? Infinity;
  if ((p.row || !state.inventory.some((r) => r.id === p.item)) && state.inventory.length >= cap) {
    toast(env, 'toast.bag_full', undefined, pid);
    return false;
  }
  if (!claimTx(state, cmd.txId)) return false;
  mk.parcels.splice(i, 1);
  if (p.row?.uid !== undefined) putUnique(state.inventory, p.row);
  else if (p.row && isGrade(p.row.g)) addGradedStack(state.inventory, p.row.id, p.row.g, p.row.qty);
  else addItem(state.inventory, p.item as ItemId, p.qty);
  toast(env, 'toast.parcel_got', undefined, pid);
  return true;
}

export function parcelsFor(state: GameState, pid: string, villageId?: string): Parcel[] {
  return (state.market?.parcels ?? []).filter((p) => p.to === pid && (!villageId || p.village === villageId));
}

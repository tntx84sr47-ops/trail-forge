/**
 * ITEMS E05 (ECONOMY-2 "Trail Exchange", pilot): a funded limit order book for wood / stone / ingot at two regional hubs.
 * The server owns every price; the client only sends a limit.
 *
 * Rules (docs/world/ECONOMY-2.md, "Exchange: market structure"):
 *  - Everything is escrowed when the order is placed. A buy at limit P reserves qty·P + the maximum fee; a sell reserves the goods.
 *    No negative balances, no naked sales.
 *  - Price-time priority: best price first, then the lower sequence number (deterministic tie-break).
 *  - A trade happens at the RESTING (maker) order's price. A buyer who bid higher gets the difference back when the order closes
 *    (price improvement).
 *  - Partial fills are allowed. Cancel and expiry refund only the unfilled balance.
 *  - `ioc` (market order) = immediate-or-cancel with the player's own max price (buy) / min price (sell); the rest is refunded.
 *  - Fees: 1 % buyer + 1 % seller, rounded UP per order on its running gross (the sum of an order's fees never exceeds the
 *    reserve). They are an explicit sink (`book.sunk`), so wallets + escrow + treasuries + sunk is conserved.
 *  - Self-match: if the best opposite order belongs to the same member, the NEWER (incoming) order is cancelled before it
 *    executes. Exchange fills give no XP (no wash-trading rewards).
 *  - Ownership changes at the origin hub: bought goods (and goods of a cancelled or expired sell) go to the member's hub box,
 *    which `orderClaim` empties into the bag at that hub. Coins go to the wallet directly.
 *  - All amounts are integers; inputs are bounded; each command is idempotent by txId; fill history is immutable (ids F<seq>)
 *    and keeps the last FILL_KEEP fills.
 */
import type { GameEvent, GameState } from './types.ts';
import { RECIPES, type ItemId } from './data.ts';
import { addItem, itemQty, takeItem } from './inventory.ts';
import { acct, claimTx, ensureMarket, MARKET_PAD, midAt, TRADE_KEYS, txSeen, villageMarket, type TradeKey } from './market.ts';
import { regionAt } from './world/regions.ts';
import { baseValueOf } from './economy.ts';
import economyJson from '../data/economy.json';
import { tickLots } from './orderbook-lots.ts';

/**
 * IQ4a: the goods on the exchange come from a catalog (data/economy.json `book`: id → [caravan load, caravan cap]) — plain
 * stackable goods only. Was wood / stone / ingot; now also plank, fiber, hide, leather, rope, cloth, charcoal.
 */
const BOOK_CATALOG: Record<string, [number, number]> = Object.fromEntries(
  Object.entries((economyJson as { book?: Record<string, unknown> }).book ?? {}).filter(([k, v]) => !k.startsWith('_') && Array.isArray(v)) as [string, [number, number]][],
);
export const BOOK_ITEMS: readonly string[] = Object.freeze(Object.keys(BOOK_CATALOG));
export type BookItem = string;
export type Side = 'buy' | 'sell';

export const FEE_BP = 100; // 1 % per side, in basis points
export const MAX_QTY = 999;
export const MAX_PRICE = 9999;
export const MAX_OPEN = 10; // open orders per member
export const MAX_SIDE = 200; // resting orders per hub, item and side
export const TTL_DEFAULT = 2 * 3600; // sim seconds
export const TTL_MIN = 60;
export const TTL_MAX = 24 * 3600;
export const FILL_KEEP = 300;
export const HUB_COUNT = 2;

export interface Order {
  id: string;
  seq: number;
  pid: string;
  v: string;
  item: BookItem;
  side: Side;
  price: number;
  /** Unfilled quantity (for a sell: the goods still in escrow). */
  qty: number;
  q0: number;
  /** Buy only: coins still reserved (unfilled qty·price + unused fee reserve + accumulated price improvement). */
  esc: number;
  /** Running gross traded and fee paid by this order (fee = ceil(gross·1 %) − already paid). */
  gross: number;
  fee: number;
  t: number;
  exp: number;
}

export interface Fill {
  id: string;
  v: string;
  item: BookItem;
  price: number;
  qty: number;
  buyer: string;
  seller: string;
  /** Which side rested on the book (its price is the trade price). */
  maker: Side;
  gross: number;
  feeB: number;
  feeS: number;
  t: number;
}

export interface Book {
  seq: number;
  orders: Order[];
  fills: Fill[];
  /** Goods owned at a hub: box[pid][village][item]. */
  box: Record<string, Record<string, Record<string, number>>>;
  /** Fees taken out of circulation (explicit sink). */
  sunk: number;
  /** E07: sim time of the last NPC refresh. */
  npcT?: number;
  /** E07: villages join the book only once a player has used it (worlds without exchange use are untouched). */
  live?: boolean;
  /** E07: villages never trade on this book (world option; the E05/E06 unit tests use it to test a players-only book). */
  npcOff?: boolean;
  /** I-A1: sim time of the last caravan refresh. */
  carT?: number;
  /** I-A1: the caravan at each hub (account `car:<hub>`): goods and coins it brought, and when the next one arrives. */
  car?: Record<string, Caravan>;
  /** I-A1: everything caravans brought into the world (an explicit source, subtracted in invariants.ts ledger). */
  carMint?: { coins: number; goods: Record<string, number> };
}

/** I-A1: a hub's caravan pool. Its orders escrow from here; what it sells pays in here, what it buys lands here. */
export interface Caravan {
  goods: Record<string, number>;
  coins: number;
  /** Sim time the next caravan arrives. */
  next: number;
}

export type BookCommand =
  | { type: 'orderPlace'; villageId: string; side: Side; item: string; qty: number; price: number; ioc?: boolean; ttl?: number; txId?: string; rev?: string; quoteExp?: number }
  | { type: 'orderCancel'; id: string; txId?: string }
  | { type: 'orderClaim'; villageId: string; txId?: string };

export type BookResult = 'ok' | 'dup' | 'bad' | 'far' | 'need' | 'limit' | 'self' | 'full' | 'stale';

interface Env {
  events: GameEvent[];
  bagCap?: () => number;
}

export function ensureBook(state: GameState): Book {
  const mk = ensureMarket(state) as { book?: Book };
  const b = mk.book;
  if (b && Array.isArray(b.orders) && Array.isArray(b.fills) && b.box && typeof b.seq === 'number') return b;
  mk.book = {
    seq: Number.isFinite(b?.seq) ? b!.seq : 0,
    orders: Array.isArray(b?.orders) ? b!.orders : [],
    fills: Array.isArray(b?.fills) ? b!.fills : [],
    box: b?.box && typeof b.box === 'object' ? b.box : {},
    sunk: Number.isFinite(b?.sunk) ? b!.sunk : 0,
  };
  return mk.book;
}

/** Fee of an order whose running gross is `gross`, given what it already paid. Never more than ceil(total gross · 1 %). */
export const feeOn = (gross: number): number => Math.ceil((gross * FEE_BP) / 10_000);
/** Coins a buy order at `price` for `qty` reserves. */
export const buyReserve = (qty: number, price: number): number => qty * price + feeOn(qty * price);

/** The pilot hubs: the first village (by list order) of each of the first HUB_COUNT distinct regions. */
export function exchangeHubs(state: GameState): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const v of state.villages ?? []) {
    const r = regionAt(v.center.x, v.center.z).id;
    if (seen.has(r)) continue;
    seen.add(r);
    out.push(v.id);
    if (out.length >= HUB_COUNT) break;
  }
  if (out.length < HUB_COUNT) for (const v of state.villages ?? []) if (out.length < HUB_COUNT && !out.includes(v.id)) out.push(v.id);
  return out;
}

const toast = (env: Env, key: string, args?: Record<string, string | number>, pid?: string) =>
  env.events.push(pid ? { type: 'toast', key, args, pid } : { type: 'toast', key, args });

const isInt = (n: unknown, lo: number, hi: number): n is number => typeof n === 'number' && Number.isInteger(n) && n >= lo && n <= hi;

function nearHub(state: GameState, villageId: string): boolean {
  const m = villageMarket(state, villageId);
  if (!m) return false;
  const p = state.player.position;
  return Math.hypot(m.center.x - p.x, m.center.z - p.z) <= m.radius + MARKET_PAD;
}

/** E07: a village trades on the book under the account `npc:<villageId>`: its coins are the treasury, its goods the village stock. */
export const NPC_PREFIX = 'npc:';
export const isNpc = (pid: string): boolean => pid.startsWith(NPC_PREFIX);
const npcVillage = (state: GameState, pid: string) => state.villages.find((v) => v.id === pid.slice(NPC_PREFIX.length));
/** I-A1: the hub caravan trades under `car:<villageId>` (its own pool, not the village stock). */
export const CAR_PREFIX = 'car:';
export const isCar = (pid: string): boolean => pid.startsWith(CAR_PREFIX);
const carPool = (b: Book, pid: string): Caravan | undefined => b.car?.[pid.slice(CAR_PREFIX.length)];
/** Village stock key for a book item (ingot has none: players only). */
export const npcKey = (item: string): 'wood' | 'stone' | null => (item === 'wood' || item === 'stone' ? item : null);

function boxAdd(state: GameState, b: Book, pid: string, v: string, item: string, n: number): void {
  if (n <= 0) return;
  if (isCar(pid)) {
    const c = carPool(b, pid);
    if (c) c.goods[item] = (c.goods[item] ?? 0) + n;
    return;
  }
  if (isNpc(pid)) {
    const vil = npcVillage(state, pid);
    const k = npcKey(item);
    if (vil && k) vil.stock[k] += n;
    return;
  }
  const pv = ((b.box[pid] ??= {})[v] ??= {});
  pv[item] = (pv[item] ?? 0) + n;
}

/** Coins to a member's wallet (active or slice), or to the village treasury for an NPC account. */
function pay(state: GameState, pid: string, n: number): void {
  if (isCar(pid)) {
    const c = carPool(ensureBook(state), pid);
    if (c) c.coins += n;
    return;
  }
  if (isNpc(pid)) {
    const vil = npcVillage(state, pid);
    if (vil) vil.stock.coins += n;
    return;
  }
  const a = acct(state, pid);
  if (a) a.coins += n;
}

/** Close an order (filled, cancelled, expired): refund its unfilled balance and take it off the book. */
function close(state: GameState, b: Book, o: Order, toBag = false): void {
  if (o.side === 'buy') {
    if (o.esc > 0) pay(state, o.pid, o.esc);
    o.esc = 0;
  } else if (o.qty <= 0) {
    /* fully filled: nothing to return */
  } else if (toBag && o.pid === state.activeId) addItem(state.inventory, o.item as ItemId, o.qty);
  else boxAdd(state, b, o.pid, o.v, o.item, o.qty);
  o.qty = 0;
  const i = b.orders.indexOf(o);
  if (i >= 0) b.orders.splice(i, 1);
}

/** Best resting order on the other side that crosses `limit`, by price then sequence. */
function best(b: Book, o: Order): Order | undefined {
  let top: Order | undefined;
  for (const x of b.orders) {
    if (x === o || x.v !== o.v || x.item !== o.item || x.side === o.side || x.qty <= 0) continue;
    if (o.side === 'buy' ? x.price > o.price : x.price < o.price) continue;
    if (!top) top = x;
    else if (o.side === 'buy' ? x.price < top.price || (x.price === top.price && x.seq < top.seq) : x.price > top.price || (x.price === top.price && x.seq < top.seq)) top = x;
  }
  return top;
}

function settle(state: GameState, b: Book, buy: Order, sell: Order, qty: number, price: number, maker: Side): Fill {
  const gross = qty * price;
  buy.gross += gross;
  const feeB = feeOn(buy.gross) - buy.fee;
  buy.fee += feeB;
  buy.esc -= gross + feeB;
  sell.gross += gross;
  const feeS = feeOn(sell.gross) - sell.fee;
  sell.fee += feeS;
  buy.qty -= qty;
  sell.qty -= qty;
  pay(state, sell.pid, gross - feeS);
  // Price improvement and unused fee reserve go back now: keep only what the unfilled rest can still cost.
  const need = buy.qty * buy.price + feeOn(buy.gross + buy.qty * buy.price) - buy.fee;
  if (buy.esc > need) {
    pay(state, buy.pid, buy.esc - need);
    buy.esc = need;
  }
  boxAdd(state, b, buy.pid, buy.v, buy.item, qty);
  b.sunk += feeB + feeS;
  b.seq += 1;
  const f: Fill = { id: `F${b.seq}`, v: buy.v, item: buy.item, price, qty, buyer: buy.pid, seller: sell.pid, maker, gross, feeB, feeS, t: state.simTime };
  b.fills.push(f);
  if (b.fills.length > FILL_KEEP) b.fills.splice(0, b.fills.length - FILL_KEEP);
  return f;
}

/** Execute an incoming order against the book (price-time priority, maker price). Stops at a self-match. */
function match(state: GameState, b: Book, o: Order): { filled: number; self: boolean } {
  let filled = 0;
  for (let top = best(b, o); top && o.qty > 0; top = best(b, o)) {
    if (top.pid === o.pid) return { filled, self: true };
    const q = Math.min(o.qty, top.qty);
    if (o.side === 'buy') settle(state, b, o, top, q, top.price, 'sell');
    else settle(state, b, top, o, q, top.price, 'buy');
    filled += q;
    if (top.qty <= 0) close(state, b, top);
  }
  return { filled, self: false };
}

/** Place a limit (or IOC) order for the active member at a hub. All checks happen before anything changes. */
export function orderPlace(state: GameState, env: Env, cmd: Extract<BookCommand, { type: 'orderPlace' }>): BookResult {
  const pid = state.activeId;
  const b = ensureBook(state);
  const item = cmd.item as BookItem;
  if (!exchangeHubs(state).includes(cmd.villageId) || !(BOOK_ITEMS as readonly string[]).includes(item)) return 'bad';
  if ((cmd.side !== 'buy' && cmd.side !== 'sell') || !isInt(cmd.qty, 1, MAX_QTY) || !isInt(cmd.price, 1, MAX_PRICE)) return 'bad';
  if (!nearHub(state, cmd.villageId)) {
    toast(env, 'toast.market_far', undefined, pid);
    return 'far';
  }
  if (txSeen(state, cmd.txId)) return 'dup';
  // E06: an order sent from a quote names the book revision and the quote expiry; if the book moved or the quote is old,
  // nothing happens and the player sees the new prices first.
  if ((typeof cmd.rev === 'string' && cmd.rev !== bookRev(state, cmd.villageId, item)) || (typeof cmd.quoteExp === 'number' && state.simTime > cmd.quoteExp)) {
    toast(env, 'toast.order_stale', undefined, pid);
    return 'stale';
  }
  if (!cmd.ioc && b.orders.filter((o) => o.pid === pid).length >= MAX_OPEN) {
    toast(env, 'toast.order_limit', { n: MAX_OPEN }, pid);
    return 'limit';
  }
  const reserve = cmd.side === 'buy' ? buyReserve(cmd.qty, cmd.price) : 0;
  if (cmd.side === 'buy' ? state.coins < reserve : itemQty(state.inventory, item as ItemId) < cmd.qty) {
    toast(env, 'toast.need', undefined, pid);
    return 'need';
  }
  claimTx(state, cmd.txId);
  if (!b.live && !b.npcOff) npcActivate(state); // first use: the hub villages put up their quotes before this order matches
  if (cmd.side === 'buy') state.coins -= reserve;
  else takeItem(state.inventory, item as ItemId, cmd.qty);
  b.seq += 1;
  const ttl = isInt(cmd.ttl, TTL_MIN, TTL_MAX) ? cmd.ttl : TTL_DEFAULT;
  const o: Order = { id: `O${b.seq}`, seq: b.seq, pid, v: cmd.villageId, item, side: cmd.side, price: cmd.price, qty: cmd.qty, q0: cmd.qty, esc: reserve, gross: 0, fee: 0, t: state.simTime, exp: state.simTime + ttl };
  b.orders.push(o);
  const m = match(state, b, o);
  const filled = m.filled;
  let res: BookResult = 'ok';
  if (m.self) {
    res = 'self'; // self-match: the newer order is cancelled before it executes
    toast(env, 'toast.order_self', undefined, pid);
  }
  const sideCount = b.orders.filter((x) => x.v === o.v && x.item === o.item && x.side === o.side).length;
  if (o.qty <= 0 || cmd.ioc || res === 'self' || sideCount > MAX_SIDE) {
    if (o.qty > 0 && sideCount > MAX_SIDE && res === 'ok') res = 'full';
    close(state, b, o, true); // the unfilled rest of a just-placed order returns to the bag it came from
  }
  toast(env, filled ? 'toast.order_filled' : o.qty > 0 ? 'toast.order_placed' : 'toast.order_closed', { n: filled, left: o.qty }, pid);
  return res;
}

/** Cancel the active member's own order: refunds only the unfilled balance (coins to the wallet, goods to the hub box). */
export function orderCancel(state: GameState, env: Env, cmd: Extract<BookCommand, { type: 'orderCancel' }>): BookResult {
  const pid = state.activeId;
  const b = ensureBook(state);
  const o = b.orders.find((x) => x.id === cmd.id);
  if (!o || o.pid !== pid) return 'bad';
  if (!claimTx(state, cmd.txId)) return 'dup';
  close(state, b, o);
  toast(env, 'toast.order_cancelled', undefined, pid);
  return 'ok';
}

/** Move everything the active member owns at this hub into the bag (what does not fit stays in the box). */
export function orderClaim(state: GameState, env: Env, cmd: Extract<BookCommand, { type: 'orderClaim' }>): BookResult {
  const pid = state.activeId;
  const b = ensureBook(state);
  const box = b.box[pid]?.[cmd.villageId];
  if (!box || !Object.keys(box).length) return 'bad';
  if (!nearHub(state, cmd.villageId)) {
    toast(env, 'toast.market_far', undefined, pid);
    return 'far';
  }
  if (!claimTx(state, cmd.txId)) return 'dup';
  const cap = env.bagCap?.() ?? Infinity;
  let full = false;
  for (const [item, n] of Object.entries(box)) {
    if (!state.inventory.some((r) => r.id === item && r.g === undefined && r.dur === undefined && r.uid === undefined) && state.inventory.length >= cap) {
      full = true;
      continue;
    }
    addItem(state.inventory, item as ItemId, n);
    delete box[item];
  }
  if (!Object.keys(box).length) delete b.box[pid]![cmd.villageId];
  if (b.box[pid] && !Object.keys(b.box[pid]!).length) delete b.box[pid];
  toast(env, full ? 'toast.bag_full' : 'toast.order_claimed', undefined, pid);
  return full ? 'full' : 'ok';
}

/** World tick: expired orders close (refund), with a toast to the owner. */
export function tickBook(state: GameState, env: Env): void {
  tickNpc(state);
  tickLots(state, env); // IQ4b gear lots expire back to the seller's gear box
  const b = (state.market as { book?: Book } | undefined)?.book;
  if (!b?.orders.length) return;
  for (const o of [...b.orders]) {
    if (o.exp > state.simTime) continue;
    close(state, b, o);
    if (!isNpc(o.pid)) toast(env, 'toast.order_expired', undefined, o.pid);
  }
}

// ---------------------------------------------------------------------------------------------------------------- reads

export interface Level {
  price: number;
  qty: number;
}

/** Aggregated depth: bids best (highest) first, asks best (lowest) first. */
export function bookDepth(state: GameState, v: string, item: BookItem, levels = 8): { bids: Level[]; asks: Level[] } {
  const b = (state.market as { book?: Book } | undefined)?.book;
  const agg = (side: Side) => {
    const m = new Map<number, number>();
    for (const o of b?.orders ?? []) if (o.v === v && o.item === item && o.side === side && o.qty > 0) m.set(o.price, (m.get(o.price) ?? 0) + o.qty);
    return [...m.entries()].map(([price, qty]) => ({ price, qty })).sort((x, y) => (side === 'buy' ? y.price - x.price : x.price - y.price)).slice(0, levels);
  };
  return { bids: agg('buy'), asks: agg('sell') };
}

/**
 * What an immediate order for `qty` would do now against the real book (not top-of-book × qty): filled quantity, gross,
 * own fee, volume-weighted average price, and slippage vs the best price. `limit` caps the price (max for buy, min for sell).
 */
export function quoteMarket(state: GameState, v: string, item: BookItem, side: Side, qty: number, limit?: number) {
  const book = bookDepth(state, v, item, 1000);
  const levels = side === 'buy' ? book.asks : book.bids;
  let left = qty;
  let gross = 0;
  for (const l of levels) {
    if (left <= 0) break;
    if (limit !== undefined && (side === 'buy' ? l.price > limit : l.price < limit)) break;
    const q = Math.min(left, l.qty);
    gross += q * l.price;
    left -= q;
  }
  const filled = qty - left;
  const vwap = filled ? gross / filled : 0;
  const bestPx = levels[0]?.price ?? 0;
  return { filled, gross, fee: feeOn(gross), vwap, best: bestPx, slippage: bestPx ? Math.abs(vwap - bestPx) / bestPx : 0, noLiquidity: filled === 0 };
}

// ---------------------------------------------------------------------------------------------------------------- E06 DTO

export const DTO_VERSION = 1;
export const QUOTE_TTL = 30; // sim seconds a quote stays valid
export const STATS_WINDOW = 3600; // sim seconds of fills for volume / OHLC
export const CANDLE = 600; // sim seconds per candle
export const STALE_SEC = 1800; // no trade for this long → the last price is stale

/** Revision of one hub/item book: changes whenever a resting order there appears, changes size or leaves. */
export function bookRev(state: GameState, v: string, item: string): string {
  const b = (state.market as { book?: Book } | undefined)?.book;
  let h = 2166136261;
  const mix = (str: string) => {
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619) >>> 0;
  };
  for (const o of b?.orders ?? []) if (o.v === v && o.item === item) mix(`${o.id}:${o.qty}:${o.price};`);
  mix(`#${b?.fills.filter((f) => f.v === v && f.item === item).at(-1)?.id ?? ''}`);
  return h.toString(36);
}

export interface Candle {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  vol: number;
}

export interface ExchangeQuote {
  side: Side;
  qty: number;
  limit: number | null;
  filled: number;
  gross: number;
  fee: number;
  /** What the player pays (buy: gross + fee) or receives (sell: gross − fee). */
  net: number;
  vwap: number;
  best: number;
  slippage: number;
  noLiquidity: boolean;
  /** Send these back with orderPlace: a moved book or an old quote is refused ('stale'). */
  rev: string;
  exp: number;
}

/**
 * The exchange as one screen sees it (read DTO, pure, JSON-safe, bounded): hub and location, depth, last fills, volume / OHLC,
 * stale / no-liquidity flags, the member's own orders, escrow and hub box, and an optional quote. It reads the replicated world
 * state, so an online client builds it locally from the server's book; the server alone changes prices (write = BookCommand).
 */
export function exchangeView(state: GameState, pid: string, v: string, item: BookItem, q?: { side: Side; qty: number; limit?: number }) {
  const b = (state.market as { book?: Book } | undefined)?.book;
  const hubs = exchangeHubs(state);
  const m = villageMarket(state, v);
  const me = acct(state, pid);
  const pos = me?.player.position;
  const dist = m && pos ? Math.hypot(m.center.x - pos.x, m.center.z - pos.z) : Infinity;
  const fills = (b?.fills ?? []).filter((f) => f.v === v && f.item === item);
  const t0 = state.simTime - STATS_WINDOW;
  const win = fills.filter((f) => f.t >= t0);
  const candles: Candle[] = [];
  for (const f of win) {
    const t = Math.floor(f.t / CANDLE) * CANDLE;
    let c = candles.at(-1);
    if (!c || c.t !== t) candles.push((c = { t, o: f.price, h: f.price, l: f.price, c: f.price, vol: 0 }));
    c.h = Math.max(c.h, f.price);
    c.l = Math.min(c.l, f.price);
    c.c = f.price;
    c.vol += f.qty;
  }
  const vol = win.reduce((a, f) => a + f.qty, 0);
  const turnover = win.reduce((a, f) => a + f.gross, 0);
  const last = fills.at(-1);
  const depth = bookDepth(state, v, item, 8);
  const mine = (b?.orders ?? []).filter((o) => o.pid === pid);
  const rev = bookRev(state, v, item);
  let quote: ExchangeQuote | null = null;
  if (q && Number.isInteger(q.qty) && q.qty > 0) {
    const r = quoteMarket(state, v, item, q.side, Math.min(q.qty, MAX_QTY), q.limit);
    quote = {
      side: q.side, qty: Math.min(q.qty, MAX_QTY), limit: q.limit ?? null, filled: r.filled, gross: r.gross, fee: r.fee,
      net: q.side === 'buy' ? r.gross + r.fee : r.gross - r.fee, vwap: r.vwap, best: r.best, slippage: r.slippage, noLiquidity: r.noLiquidity,
      rev, exp: state.simTime + QUOTE_TTL,
    };
  }
  return {
    v: DTO_VERSION,
    at: state.simTime,
    rev,
    item,
    hub: { id: v, name: m?.name ?? null, hubs, isHub: hubs.includes(v), near: !!m && dist <= m.radius + MARKET_PAD, dist: Number.isFinite(dist) ? Math.round(dist) : null },
    depth,
    noLiquidity: { buy: !depth.asks.length, sell: !depth.bids.length },
    /** I-A1: when the next caravan reaches this hub (seconds; null off-hub) — the UI explains an empty side with it. */
    restock: { inSec: caravanIn(state, v) },
    last: fills.slice(-20).reverse().map((f) => ({ id: f.id, t: f.t, price: f.price, qty: f.qty, side: f.maker === 'sell' ? ('buy' as Side) : ('sell' as Side), mine: f.buyer === pid || f.seller === pid })),
    stats: {
      window: STATS_WINDOW, volume: vol, turnover, vwap: vol ? turnover / vol : 0, candles,
      lastPrice: last?.price ?? null, lastAt: last?.t ?? null, stale: !last || state.simTime - last.t > STALE_SEC,
    },
    me: {
      coins: me?.coins ?? 0,
      have: me ? itemQty(me.inventory, item as ItemId) : 0,
      escrowCoins: mine.filter((o) => o.side === 'buy').reduce((a, o) => a + o.esc, 0),
      escrowGoods: mine.filter((o) => o.side === 'sell' && o.item === item).reduce((a, o) => a + o.qty, 0),
      box: { ...(b?.box[pid]?.[v] ?? {}) } as Record<string, number>,
      openOrders: mine.length,
      maxOpen: MAX_OPEN,
      orders: mine.map((o) => ({ id: o.id, v: o.v, item: o.item, side: o.side, price: o.price, qty: o.qty, q0: o.q0, filled: o.q0 - o.qty, esc: o.esc, exp: o.exp })),
    },
    quote,
    limits: { maxQty: MAX_QTY, maxPrice: MAX_PRICE, feeBp: FEE_BP, ttl: { min: TTL_MIN, max: TTL_MAX, def: TTL_DEFAULT } },
  };
}
export type ExchangeView = ReturnType<typeof exchangeView>;

/** Write DTO: the command a panel sends for a quote (IOC at the player's own limit, bound to the quote's revision and expiry). */
export function orderFromQuote(view: ExchangeView, limit: number, txId: string): Extract<BookCommand, { type: 'orderPlace' }> | null {
  const q = view.quote;
  if (!q || q.noLiquidity) return null;
  return { type: 'orderPlace', villageId: view.hub.id, side: q.side, item: view.item, qty: q.qty, price: limit, ioc: true, txId, rev: q.rev, quoteExp: q.exp };
}

// ---------------------------------------------------------------------------------------------------------------- E07 NPC demand

export const NPC_PERIOD = 60; // sim seconds between village order refreshes
export const NPC_MAX_ORDER = 40; // units per village order
export const NPC_TARGET = 0.6; // a village buys only while its stock is below this share of its cap
export const NPC_BUDGET = 0.25; // share of the treasury one buy order may reserve
/** Bid below / ask above the village reference price: half the village counter spread (market.ts SPREAD 0.12). A literal, not
 *  SPREAD / 2: market.ts and orderbook.ts import each other, so a top-level read of SPREAD runs before it is set in the client. */
export const NPC_EDGE = 0.06;
export const NPC_TTL = NPC_PERIOD * 5;
export const NPC_FLOOR = 0.15; // essential stock a village never sells on the exchange (share of its cap), plus its building project

export interface NpcPlan {
  v: string;
  item: 'wood' | 'stone';
  ref: number;
  bid: number;
  ask: number;
  buyQty: number;
  sellQty: number;
  stock: number;
  reserve: number;
  target: number;
  treasury: number;
  /** Stock at or under the essential reserve: the village sells nothing. */
  stockout: boolean;
}

/**
 * What a hub village wants on the book right now: a funded bid below its reference price (only while its stock is below the
 * target, at most NPC_BUDGET of the treasury — so it never buys back without end) and an ask above it from stock over the
 * essential reserve. Reference = the same stock-dependent village price the plain market uses.
 */
export function npcPlan(state: GameState, v: string, item: 'wood' | 'stone'): NpcPlan | null {
  const m = villageMarket(state, v);
  const vil = state.villages.find((x) => x.id === v);
  if (!m || !vil) return null;
  // What the village owns, counting its own escrow on the book, so placing an order does not move its own plan.
  const own = ((state.market as { book?: Book } | undefined)?.book?.orders ?? []).filter((o) => o.pid === NPC_PREFIX + v);
  const goods = vil.stock[item] + own.filter((o) => o.side === 'sell' && o.item === item).reduce((a, o) => a + o.qty, 0);
  const treasury = vil.stock.coins + own.filter((o) => o.side === 'buy').reduce((a, o) => a + o.esc, 0);
  const stock = Math.floor(goods);
  const reserve = Math.max(m.reserve(item), Math.floor(m.cap * NPC_FLOOR));
  const ref = midAt(m, item, goods);
  const bid = Math.max(1, Math.floor(ref * (1 - NPC_EDGE)));
  const ask = Math.max(bid + 1, Math.ceil(ref * (1 + NPC_EDGE)));
  const target = Math.max(reserve, Math.floor(m.cap * NPC_TARGET));
  const budget = Math.floor(Math.max(0, treasury) * NPC_BUDGET);
  let buyQty = Math.max(0, Math.min(NPC_MAX_ORDER, target - stock));
  while (buyQty > 0 && buyReserve(buyQty, bid) > budget) buyQty--;
  // Sells only surplus above the target: the village's working stock (projects, deposits, food chains) is never escrowed.
  const sellQty = Math.max(0, Math.min(NPC_MAX_ORDER, stock - target));
  return { v, item, ref, bid, ask, buyQty, sellQty, stock, reserve, target, treasury, stockout: stock <= reserve };
}

function npcPlace(state: GameState, b: Book, v: string, item: BookItem, side: Side, qty: number, price: number): void {
  const vil = state.villages.find((x) => x.id === v);
  const k = npcKey(item);
  if (!vil || !k || qty <= 0) return;
  const reserve = side === 'buy' ? buyReserve(qty, price) : 0;
  if (side === 'buy' ? vil.stock.coins < reserve : vil.stock[k] < qty) return; // funded only
  if (side === 'buy') vil.stock.coins -= reserve;
  else vil.stock[k] -= qty;
  b.seq += 1;
  const o: Order = { id: `O${b.seq}`, seq: b.seq, pid: NPC_PREFIX + v, v, item, side, price, qty, q0: qty, esc: reserve, gross: 0, fee: 0, t: state.simTime, exp: state.simTime + NPC_TTL };
  b.orders.push(o);
  match(state, b, o);
  if (o.qty <= 0) close(state, b, o);
}

/** Villages join the book now (first player order, or a test). Idempotent. */
export function npcActivate(state: GameState): void {
  const b = ensureBook(state);
  if (b.live || b.npcOff) return;
  b.live = true;
  b.npcT = undefined;
  tickNpc(state);
}

/** World tick: every NPC_PERIOD each hub village refreshes its wood / stone orders; an unchanged order keeps its place. */
export function tickNpc(state: GameState): void {
  if (!state.villages?.length) return;
  const b = ensureBook(state);
  if (b.npcOff) return;
  // I-A1: the caravans quote from the first minute (their own goods and coins, not the village's); the hub villages join on first use.
  if (b.carT === undefined || state.simTime - b.carT >= NPC_PERIOD) {
    b.carT = state.simTime;
    tickCaravan(state, b);
  } else if (caravanStale(state, b)) tickCaravan(state, b); // I-H10: a counter good moved under a resting quote
  if (!b.live) return;
  if (b.npcT !== undefined && state.simTime - b.npcT < NPC_PERIOD) return;
  b.npcT = state.simTime;
  for (const v of exchangeHubs(state)) {
    for (const item of ['wood', 'stone'] as const) {
      const pl = npcPlan(state, v, item);
      if (!pl) continue;
      for (const side of ['buy', 'sell'] as const) {
        const cur = b.orders.find((o) => o.pid === NPC_PREFIX + v && o.item === item && o.side === side);
        const want = side === 'buy' ? pl.buyQty : pl.sellQty;
        const px = side === 'buy' ? pl.bid : pl.ask;
        // Unchanged price and size within 25 %: keep the order and its queue priority (quotes do not go stale for nothing).
        if (cur && cur.price === px && want > 0 && cur.qty * 4 >= want * 3 && cur.qty <= want && cur.exp - state.simTime > NPC_PERIOD) continue;
        if (cur) close(state, b, cur);
        npcPlace(state, b, v, item, side, want, px);
      }
    }
  }
}

/** E07 report: per hub and item, the village plan, its resting orders and the last real trade price. */
export function npcMetrics(state: GameState) {
  const b = (state.market as { book?: Book } | undefined)?.book;
  return exchangeHubs(state).flatMap((v) =>
    (['wood', 'stone'] as const).map((item) => {
      const pl = npcPlan(state, v, item)!;
      const last = (b?.fills ?? []).filter((f) => f.v === v && f.item === item).at(-1);
      const mine = (b?.orders ?? []).filter((o) => o.pid === NPC_PREFIX + v && o.item === item);
      return { ...pl, resting: mine.map((o) => ({ side: o.side, price: o.price, qty: o.qty })), lastPrice: last?.price ?? null };
    }),
  );
}

// ---------------------------------------------------------------------------------------------------------------- caravans

/**
 * I-A1 (owner: "the exchange must be usable from the first minute"). Before, a hub book had asks only from village surplus
 * above its target stock, so an early world showed "No liquidity" to a buyer, and bids only while a village had coins and
 * room. Now each hub also has a caravan:
 *  - it arrives every CARAVAN.every sim seconds with a limited load (never infinite: the pool is capped) and some coins;
 *  - it asks at a premium over the village price and bids at a discount under it, so the exchange always has a quote, but
 *    the village counter and the villages' own orders stay the better deal (no loop between them);
 *  - its orders are funded from its pool like any other; what it brought is an explicit source (`book.carMint`).
 */
export const CARAVAN = {
  every: 300,
  load: Object.fromEntries(BOOK_ITEMS.map((k) => [k, BOOK_CATALOG[k]![0]])) as Record<BookItem, number>,
  /** Arrivals fill a pool up to this; bought from players it may hold up to twice this (then it stops bidding). */
  cap: Object.fromEntries(BOOK_ITEMS.map((k) => [k, BOOK_CATALOG[k]![1]])) as Record<BookItem, number>,
  /** IQ4a: coins scale with the catalog (100 / 200 per good: the old three goods kept their 300 / 600). */
  coins: 100 * BOOK_ITEMS.length,
  coinCap: 200 * BOOK_ITEMS.length,
  askMul: 1.25,
  bidMul: 0.8,
  maxBid: 30,
} as const;

/**
 * Reference price (coins) at a hub: the village's own book reference for wood / stone (npcPlan: stock including what it
 * already escrowed, so both quote from the same number); processed goods from their inputs (IP5, refRaw), whole coins.
 */
export function caravanRef(state: GameState, v: string, item: BookItem): number | null {
  const raw = refRaw(state, v, item, 0);
  return raw === null ? null : Math.max(1, Math.round(raw));
}

/**
 * IP5: unrounded reference. Raw goods as before (wood / stone from the village plan, fiber / hide from the village counter
 * mid, others from the wood mid × value ratio); a processed good (a recipe makes it) is worth the cost of its inputs at
 * the same hub — the cheapest recipe — so workshop goods follow their inputs' regional prices instead of a fixed ratio
 * (before: leather from expensive local hide quoted at the wood ratio, and every tannery run was a big loss).
 */
export function caravanRefRaw(state: GameState, v: string, item: BookItem): number | null {
  return refRaw(state, v, item, 0);
}
function refRaw(state: GameState, v: string, item: string, depth: number): number | null {
  if (item === 'wood' || item === 'stone') return npcPlan(state, v, item)?.ref ?? null;
  // IQ4a: goods the village counter trades (fiber, hide) quote from that village's own mid, so the caravan's ×1.25 / ×0.8
  // stays outside the counter's spread (no loop between them).
  const m = villageMarket(state, v);
  const vil = state.villages.find((x) => x.id === v);
  if (m && vil && (TRADE_KEYS as readonly string[]).includes(item)) return Math.max(1, midAt(m, item as TradeKey, vil.stock[item as TradeKey]));
  if (depth < 4) {
    let best: number | null = null;
    for (const r of RECIPES) {
      if (r.output !== item || !(r.qty > 0)) continue;
      let sum = 0;
      for (const [k, n] of Object.entries(r.cost)) {
        const p = refRaw(state, v, k, depth + 1);
        if (p === null) {
          sum = NaN;
          break;
        }
        sum += p * (n ?? 0);
      }
      if (Number.isFinite(sum) && sum > 0 && (best === null || sum / r.qty < best)) best = sum / r.qty;
    }
    if (best !== null) return best;
  }
  const wood = npcPlan(state, v, 'wood');
  return wood ? wood.ref * (baseValueOf(item) / baseValueOf('wood')) : null;
}

/** The caravan's ask per good at a hub: ref × askMul, at least 2, never below the village's own ask (wood / stone). */
export function caravanAsks(state: GameState, v: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const item of BOOK_ITEMS) {
    const ref = caravanRef(state, v, item);
    if (!ref) continue;
    const pl = item === 'wood' || item === 'stone' ? npcPlan(state, v, item) : null;
    out[item] = Math.max(2, Math.ceil(ref * CARAVAN.askMul), pl ? pl.ask : 0);
  }
  return out;
}

/** Recipes made only from exchange goods into an exchange good (plank, charcoal, rope, leather, cloth …). */
export const BOOK_RECIPES = RECIPES.filter(
  (r) => r.qty > 0 && BOOK_ITEMS.includes(r.output) && Object.keys(r.cost).length > 0 && Object.keys(r.cost).every((k) => BOOK_ITEMS.includes(k)),
);

/**
 * IQ4a: the cheapest way to get one unit of each good from caravan asks — buy it, or buy the inputs and craft it (chains
 * too, to a fixed point). A caravan bid above this would pay a buy → craft → sell loop; tickCaravan caps its bids here.
 */
export function craftCost(asks: Record<string, number>): Record<string, number> {
  const cost: Record<string, number> = { ...asks };
  for (let pass = 0; pass < BOOK_ITEMS.length; pass++) {
    let changed = false;
    for (const r of BOOK_RECIPES) {
      let sum = 0;
      for (const [k, n] of Object.entries(r.cost)) sum += (cost[k] ?? Infinity) * (n as number);
      const unit = sum / r.qty;
      if (unit < (cost[r.output] ?? Infinity)) {
        cost[r.output] = unit;
        changed = true;
      }
    }
    if (!changed) break;
  }
  return cost;
}

/** Book goods whose caravan reference IS the village counter mid (refRaw): the counter trades them (wood / stone quote from
 *  the village's own book plan, which re-quotes on the same period, so they are not checked here). */
const COUNTER_GOODS = new Set<string>(['fiber', 'hide']);
/**
 * I-H10: the village counter trades fiber / hide too, and a village's stock of them swings fast (10 → 51 fiber in 40 s, the
 * counter mid 5.6 → 1.0), while the caravan re-quotes once per NPC_PERIOD. A bid posted at the old price then sat above the
 * counter's sell price (buy at the counter, sell to the caravan: a loop; 7 of 14 room seeds). True when a resting caravan
 * quote of a counter good is on the loop side of today's price: a bid above floor(ref × bidMul) or an ask under
 * ceil(ref × askMul). Only that direction: a quote that merely became less attractive waits for the regular re-quote.
 */
function caravanStale(state: GameState, b: Book): boolean {
  if (!b.car) return false;
  const refs = new Map<string, number | null>();
  for (const v of exchangeHubs(state)) {
    for (const o of b.orders) {
      if (o.pid !== CAR_PREFIX + v || !COUNTER_GOODS.has(o.item)) continue;
      const key = `${v}|${o.item}`;
      if (!refs.has(key)) refs.set(key, caravanRef(state, v, o.item));
      const ref = refs.get(key);
      if (!ref) continue;
      if (o.side === 'buy' ? o.price > Math.max(1, Math.floor(ref * CARAVAN.bidMul)) : o.price < Math.max(2, Math.ceil(ref * CARAVAN.askMul))) return true;
    }
  }
  return false;
}

/** Arrivals (refill up to the cap, minted explicitly) and the caravan's asks / bids at every hub. */
function tickCaravan(state: GameState, b: Book): void {
  b.car ??= {};
  b.carMint ??= { coins: 0, goods: {} };
  for (const v of exchangeHubs(state)) {
    const c = (b.car[v] ??= { goods: {}, coins: 0, next: state.simTime });
    const resting = (item: string, side: Side) => b.orders.filter((o) => o.pid === CAR_PREFIX + v && o.item === item && o.side === side);
    if (state.simTime >= c.next) {
      for (const item of BOOK_ITEMS) {
        const onBook = resting(item, 'sell').reduce((a, o) => a + o.qty, 0);
        const add = Math.max(0, Math.min(CARAVAN.load[item], CARAVAN.cap[item] - (c.goods[item] ?? 0) - onBook));
        c.goods[item] = (c.goods[item] ?? 0) + add;
        b.carMint.goods[item] = (b.carMint.goods[item] ?? 0) + add;
      }
      const held = c.coins + b.orders.filter((o) => o.pid === CAR_PREFIX + v && o.side === 'buy').reduce((a, o) => a + o.esc, 0);
      const coins = Math.max(0, Math.min(CARAVAN.coins, CARAVAN.coinCap - held));
      c.coins += coins;
      b.carMint.coins += coins;
      c.next = c.next + CARAVAN.every > state.simTime ? c.next + CARAVAN.every : state.simTime + CARAVAN.every; // long gap: no backlog of caravans
    }
    // Coins for bids are shared evenly by the catalog goods (before, wood took them all and ingot had no bid).
    const purse = c.coins + b.orders.filter((o) => o.pid === CAR_PREFIX + v && o.side === 'buy').reduce((a, o) => a + o.esc, 0);
    const share = Math.floor(purse / BOOK_ITEMS.length);
    const asks = caravanAsks(state, v);
    const craft = craftCost(asks);
    for (const item of BOOK_ITEMS) {
      const ref = caravanRef(state, v, item);
      const ask = asks[item];
      if (!ref || ask === undefined) continue;
      // Never better than the village's own quotes (bid at most its bid, ask at least its ask): no cross, no loop between them.
      // IQ4a: and never above what the good costs to make from caravan goods (buy → craft → sell never pays).
      const pl = item === 'wood' || item === 'stone' ? npcPlan(state, v, item) : null;
      const bid = Math.max(1, Math.min(ask - 1, Math.floor(ref * CARAVAN.bidMul), pl ? pl.bid : Infinity, Math.floor(craft[item] ?? Infinity)));
      for (const side of ['sell', 'buy'] as const) {
        const px = side === 'sell' ? ask : bid;
        const cur = resting(item, side);
        // What the caravan would post with everything it holds for this side (pool + its own order on the book).
        const goods = Math.floor(c.goods[item] ?? 0) + cur.reduce((a, o) => a + o.qty, 0);
        const coins = Math.min(share, c.coins + cur.reduce((a, o) => a + o.esc, 0));
        let qty: number;
        if (side === 'sell') qty = Math.min(NPC_MAX_ORDER, goods);
        else {
          // Arrivals fill only up to the cap; player sales may take it up to twice the cap, so a seller always finds this buyer.
          qty = Math.min(CARAVAN.maxBid, Math.max(0, 2 * CARAVAN.cap[item] - Math.floor(c.goods[item] ?? 0) - resting(item, 'sell').reduce((a, o) => a + o.qty, 0)));
          while (qty > 0 && buyReserve(qty, px) > coins) qty--;
        }
        // Same price and size, not about to expire: keep the order and its queue priority.
        if (cur.length === 1 && cur[0]!.price === px && cur[0]!.qty === qty && cur[0]!.exp - state.simTime > NPC_PERIOD) continue;
        for (const o of cur) close(state, b, o); // goods / coins back to the pool, then re-quote at today's price
        if (qty <= 0) continue;
        if (side === 'sell') c.goods[item] = (c.goods[item] ?? 0) - qty;
        const esc = side === 'buy' ? buyReserve(qty, px) : 0;
        c.coins -= esc;
        b.seq += 1;
        const o: Order = { id: `O${b.seq}`, seq: b.seq, pid: CAR_PREFIX + v, v, item, side, price: px, qty, q0: qty, esc, gross: 0, fee: 0, t: state.simTime, exp: state.simTime + NPC_TTL };
        b.orders.push(o);
        match(state, b, o);
        if (o.qty <= 0) close(state, b, o);
      }
    }
  }
}

/** Seconds until the next caravan reaches this hub (null: not a hub, or the book has no caravans yet). */
export function caravanIn(state: GameState, v: string): number | null {
  const c = (state.market as { book?: Book } | undefined)?.book?.car?.[v];
  return c ? Math.max(0, Math.ceil(c.next - state.simTime)) : null;
}

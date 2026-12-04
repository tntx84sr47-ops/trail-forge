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
import type { ItemId } from './data.ts';
import { addItem, itemQty, takeItem } from './inventory.ts';
import { acct, claimTx, ensureMarket, MARKET_PAD, txSeen, villageMarket } from './market.ts';
import { regionAt } from './world/regions.ts';

export const BOOK_ITEMS = ['wood', 'stone', 'ingot'] as const;
export type BookItem = (typeof BOOK_ITEMS)[number];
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
}

export type BookCommand =
  | { type: 'orderPlace'; villageId: string; side: Side; item: string; qty: number; price: number; ioc?: boolean; ttl?: number; txId?: string }
  | { type: 'orderCancel'; id: string; txId?: string }
  | { type: 'orderClaim'; villageId: string; txId?: string };

export type BookResult = 'ok' | 'dup' | 'bad' | 'far' | 'need' | 'limit' | 'self' | 'full';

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

function boxAdd(b: Book, pid: string, v: string, item: string, n: number): void {
  if (n <= 0) return;
  const pv = ((b.box[pid] ??= {})[v] ??= {});
  pv[item] = (pv[item] ?? 0) + n;
}

/** Coins to a member's wallet (active or slice). */
function pay(state: GameState, pid: string, n: number): void {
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
  else boxAdd(b, o.pid, o.v, o.item, o.qty);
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
  boxAdd(b, buy.pid, buy.v, buy.item, qty);
  b.sunk += feeB + feeS;
  b.seq += 1;
  const f: Fill = { id: `F${b.seq}`, v: buy.v, item: buy.item, price, qty, buyer: buy.pid, seller: sell.pid, maker, gross, feeB, feeS, t: state.simTime };
  b.fills.push(f);
  if (b.fills.length > FILL_KEEP) b.fills.splice(0, b.fills.length - FILL_KEEP);
  return f;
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
  if (cmd.side === 'buy') state.coins -= reserve;
  else takeItem(state.inventory, item as ItemId, cmd.qty);
  b.seq += 1;
  const ttl = isInt(cmd.ttl, TTL_MIN, TTL_MAX) ? cmd.ttl : TTL_DEFAULT;
  const o: Order = { id: `O${b.seq}`, seq: b.seq, pid, v: cmd.villageId, item, side: cmd.side, price: cmd.price, qty: cmd.qty, q0: cmd.qty, esc: reserve, gross: 0, fee: 0, t: state.simTime, exp: state.simTime + ttl };
  b.orders.push(o);
  let filled = 0;
  let res: BookResult = 'ok';
  for (let top = best(b, o); top && o.qty > 0; top = best(b, o)) {
    if (top.pid === pid) {
      res = 'self'; // self-match: the newer order is cancelled before it executes
      toast(env, 'toast.order_self', undefined, pid);
      break;
    }
    const q = Math.min(o.qty, top.qty);
    if (o.side === 'buy') settle(state, b, o, top, q, top.price, 'sell');
    else settle(state, b, top, o, q, top.price, 'buy');
    filled += q;
    if (top.qty <= 0) close(state, b, top);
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
  const b = (state.market as { book?: Book } | undefined)?.book;
  if (!b?.orders.length) return;
  for (const o of [...b.orders]) {
    if (o.exp > state.simTime) continue;
    close(state, b, o);
    toast(env, 'toast.order_expired', undefined, o.pid);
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
